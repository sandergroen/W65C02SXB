# Flash Programming

## Introduction

The W65C02SXB uses an **SST39SF040** Flash ROM chip - a type of memory that can be electrically erased and reprogrammed. Unlike old-school EPROMs that needed UV light to erase, Flash ROM can be programmed right on the board!

This is how you upload your own programs to the SXB: the WDC firmware receives your code via USB and programs it into one of the user banks (0, 1, or 2).

But Flash programming isn't as simple as writing to RAM. You can't just `STA $8000` and expect it to work! Flash requires special **command sequences** - a kind of "secret handshake" to unlock it.

```text
RAM vs Flash Writing:

RAM:                           Flash:
┌───────────────┐              ┌───────────────┐
│               │              │               │
│  STA $0200    │              │  Unlock 1     │
│               │              │  Unlock 2     │
│    Done! ✓    │              │  Program Cmd  │
│               │              │  Write Data   │
│               │              │  Wait...      │
│               │              │    Done! ✓    │
│               │              │               │
└───────────────┘              └───────────────┘
    1 step                        5+ steps!
```

In this document, we'll explore how Flash works and how the firmware programs it.

## Prerequisites

Before diving in, you should understand:

- [ROM Banking](rom-banking.md) - How the 128KB Flash is divided into banks
- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware appears as memory

---

## SST39SF040 Overview

### What is Flash Memory?

Flash memory is a type of **non-volatile** storage - it keeps its data even when power is off. The SST39SF040 on the W65C02SXB is a:

| Feature | Value |
| ------- | ----- |
| Capacity | 512 Kbit (64KB) × 8 = 4 Mbit total |
| Organization | 524,288 bytes (512KB) |
| **On SXB** | 128KB used (only 1 Mbit wired) |
| Sector size | 4KB (4,096 bytes) |
| Banks on SXB | 4 × 32KB = 128KB |

### How Flash Differs from RAM

| Feature | RAM | Flash |
| ------- | --- | ----- |
| Read | Instant | Instant |
| Write | Instant | Requires command sequence |
| Erase | N/A (just overwrite) | Required before programming |
| Erase unit | N/A | Sector (4KB) or chip |
| Default state | Random | All $FF after erase |
| Programming | Write any value | Can only change 1→0 |

### The "1 to 0 Only" Rule

This is crucial: **Flash can only change bits from 1 to 0 during programming**.

```text
Erased byte:      $FF = %11111111

Can program to:   $AA = %10101010  ✓  (some 1s→0s)
                  $00 = %00000000  ✓  (all 1s→0s)

After programming $AA:
Current value:    $AA = %10101010

Can program to:   $A0 = %10100000  ✓  (more 1s→0s)
Cannot program:   $FF = %11111111  ✗  (would need 0→1!)
Cannot program:   $AB = %10101011  ✗  (bit 0 would need 0→1)
```

**To write new data, you must erase first!** Erasing resets all bits to 1.

---

## Software Data Protection

### Why Protection?

The SST39SF040 has **Software Data Protection** (SDP) built in. This prevents accidental writes from corrupting the Flash - imagine a runaway program randomly writing to ROM addresses!

SDP requires a specific "unlock sequence" before any program or erase operation. Random writes without the sequence are simply ignored.

### The Magic Addresses

Two special addresses are used for commands:

| Address (Flash) | Address (CPU, Bank 0) | Purpose |
| --------------- | --------------------- | ------- |
| $5555 | $D555 | Command address 1 |
| $2AAA | $AAAA | Command address 2 |

**Note:** The CPU sees these addresses differently due to memory mapping!

```text
Flash Address to CPU Address Mapping:

Flash ROM is mapped at $8000-$FFFF, so:
  Flash $5555 → CPU $8000 + $5555 = $D555
  Flash $2AAA → CPU $8000 + $2AAA = $AAAA

BUT wait! These are in the ROM range, so they work directly.
Actually, with the SST chip wired on the SXB:
  - Commands go to $5555 and $2AAA (absolute Flash addresses)
  - The CPU writes to $D555 and $AAAA work because A15 is part of Flash addressing
```

### Command Summary

| Operation | Sequence |
| --------- | -------- |
| Byte Program | $AA→$5555, $55→$2AAA, $A0→$5555, Data→Addr |
| Sector Erase | $AA→$5555, $55→$2AAA, $80→$5555, $AA→$5555, $55→$2AAA, $30→Sector |
| Chip Erase | $AA→$5555, $55→$2AAA, $80→$5555, $AA→$5555, $55→$2AAA, $10→$5555 |
| Software ID | $AA→$5555, $55→$2AAA, $90→$5555 |
| Exit ID | $AA→$5555, $55→$2AAA, $F0→$5555 |

---

## Byte Programming

### The Sequence

To program a single byte:

```text
Step 1: Write $AA to $5555    (Unlock cycle 1)
Step 2: Write $55 to $2AAA    (Unlock cycle 2)
Step 3: Write $A0 to $5555    (Byte program command)
Step 4: Write DATA to ADDR    (The actual byte and destination)
Step 5: Wait for completion   (Toggle bit or delay)
```

### Timing Diagram

```text
       ┌─────────────────────────────────────────────────────────────┐
       │                  Byte Program Sequence                       │
       └─────────────────────────────────────────────────────────────┘
       
Write: │ $AA    │ $55    │ $A0    │ DATA   │         │
       │        │        │        │        │         │
Addr:  │ $5555  │ $2AAA  │ $5555  │ Target │         │
       │        │        │        │        │         │
       │   1    │   2    │   3    │   4    │    5    │
       │ Unlock │ Unlock │  Cmd   │ Write  │  Wait   │
       │        │        │        │        │ ~20µs   │
       ├────────┼────────┼────────┼────────┼─────────┤
                                           │         │
                                           └── Busy ─┘
```

### Assembly Implementation

```asm
;===============================================================================
; FLASH_PROGRAM_BYTE - Program a single byte to Flash
;-------------------------------------------------------------------------------
; Inputs:
;   A = Byte to program
;   X = Destination address low byte
;   Y = Destination address high byte
; Outputs:
;   Carry = 0 if success, 1 if failed
; Note:
;   Address must be erased ($FF) first!
;   This routine must run from RAM (not Flash!)
;===============================================================================
FLASH_PROGRAM_BYTE:
        pha                     ; Save data byte
        
        ; Unlock sequence
        lda     #$AA
        sta     $D555           ; Unlock 1: $AA → $5555
        lda     #$55
        sta     $AAAA           ; Unlock 2: $55 → $2AAA
        lda     #$A0
        sta     $D555           ; Command: Byte program
        
        ; Write the data
        pla                     ; Retrieve data byte
        stx     ADDR_LO         ; Set up indirect address
        sty     ADDR_HI
        sta     (ADDR_LO)       ; Write to destination
        
        ; Wait for completion (toggle bit method)
        ; DQ6 toggles on each read while busy, stops when done
@wait:  lda     (ADDR_LO)       ; Read programmed location
        cmp     (ADDR_LO)       ; Read again
        bne     @wait           ; If different, still busy
        
        ; Verify
        cmp     (ADDR_LO)       ; Compare with target
        beq     @success
        sec                     ; Set carry = error
        rts
@success:
        clc                     ; Clear carry = success
        rts
```

### Programming Time

| Parameter | Min | Typ | Max |
| --------- | --- | --- | --- |
| Byte Program | - | 14µs | 20µs |

At 8MHz, that's about 160 CPU cycles - very fast!

---

## Sector Erase

### What is a Sector?

The Flash is divided into **sectors** of 4KB each:

```text
Bank 0 (32KB):
┌──────────────────────────────────────────────────────────────┐
│ Sector 0  │ Sector 1  │ Sector 2  │ ... │ Sector 7  │
│ $8000-    │ $9000-    │ $A000-    │     │ $F000-    │
│ $8FFF     │ $9FFF     │ $AFFF     │     │ $FFFF     │
│  (4KB)    │  (4KB)    │  (4KB)    │     │  (4KB)    │
└──────────────────────────────────────────────────────────────┘
     8 sectors per 32KB bank = 32 sectors total in 128KB
```

**Important:** You cannot erase individual bytes. The smallest erasable unit is one 4KB sector.

### Sector Erase Sequence

```text
Step 1: Write $AA to $5555    (Unlock cycle 1)
Step 2: Write $55 to $2AAA    (Unlock cycle 2)
Step 3: Write $80 to $5555    (Erase command)
Step 4: Write $AA to $5555    (Unlock cycle 1 again)
Step 5: Write $55 to $2AAA    (Unlock cycle 2 again)
Step 6: Write $30 to SECTOR   (Sector erase + sector address)
Step 7: Wait for completion   (25ms typical!)
```

### Sector Erase Timing

```text
       ┌─────────────────────────────────────────────────────────────────────┐
       │                    Sector Erase Sequence                             │
       └─────────────────────────────────────────────────────────────────────┘
       
Write: │ $AA    │ $55    │ $80    │ $AA    │ $55    │ $30    │         │
       │        │        │        │        │        │        │         │
Addr:  │ $5555  │ $2AAA  │ $5555  │ $5555  │ $2AAA  │ Sector │         │
       │        │        │        │        │        │        │         │
       │   1    │   2    │   3    │   4    │   5    │   6    │    7    │
       │ Unlock │ Unlock │ Erase  │ Unlock │ Unlock │ Sector │  Wait   │
       │        │        │  Cmd   │        │        │  Addr  │  ~25ms  │
       ├────────┼────────┼────────┼────────┼────────┼────────┼─────────┤
                                                              │         │
                                                              └── Busy ─┘
```

### Sector Erase Code

```asm
;===============================================================================
; FLASH_ERASE_SECTOR - Erase a 4KB sector
;-------------------------------------------------------------------------------
; Inputs:
;   A = Sector address high byte (e.g., $80 for sector at $8000)
; Outputs:
;   Carry = 0 if success, 1 if failed
; Note:
;   This erases 4KB! All bytes become $FF.
;   Takes ~25ms - about 200,000 CPU cycles at 8MHz!
;   Must run from RAM!
;===============================================================================
FLASH_ERASE_SECTOR:
        sta     SECTOR_HI       ; Save sector address
        
        ; Erase unlock sequence (6 writes!)
        lda     #$AA
        sta     $D555           ; Unlock 1
        lda     #$55
        sta     $AAAA           ; Unlock 2
        lda     #$80
        sta     $D555           ; Erase setup command
        lda     #$AA
        sta     $D555           ; Unlock 1 again
        lda     #$55
        sta     $AAAA           ; Unlock 2 again
        
        ; Issue sector erase
        lda     #$30
        ldy     SECTOR_HI
        sty     ADDR_HI
        lda     #$00
        sta     ADDR_LO
        lda     #$30
        sta     (ADDR_LO)       ; Sector erase to sector address
        
        ; Wait for completion - this takes ~25ms!
        ; Toggle bit method
@wait:  lda     (ADDR_LO)       ; Read from sector
        cmp     (ADDR_LO)       ; Read again
        bne     @wait           ; Still toggling = busy
        
        ; Verify (should be $FF)
        lda     (ADDR_LO)
        cmp     #$FF
        bne     @error
        clc
        rts
@error:
        sec
        rts
```

### Erase Time

| Parameter | Min | Typ | Max |
| --------- | --- | --- | --- |
| Sector Erase | - | 25ms | 50ms |

At 8MHz, that's **200,000 to 400,000** CPU cycles! This is why the firmware must wait.

---

## Chip Erase

### When to Use

Chip erase erases the **entire Flash chip** - all 128KB (or 512KB on a full SST39SF040). Use this only when you want to completely wipe everything.

**WARNING:** On the W65C02SXB, chip erase would erase Bank 3 (WDC firmware)! You'd need an external programmer to recover.

### Chip Erase Sequence

```text
Step 1: Write $AA to $5555    (Unlock cycle 1)
Step 2: Write $55 to $2AAA    (Unlock cycle 2)
Step 3: Write $80 to $5555    (Erase command)
Step 4: Write $AA to $5555    (Unlock cycle 1 again)
Step 5: Write $55 to $2AAA    (Unlock cycle 2 again)
Step 6: Write $10 to $5555    (Chip erase command)
Step 7: Wait for completion   (100ms typical!)
```

### Chip Erase Code

```asm
;===============================================================================
; FLASH_ERASE_CHIP - Erase entire Flash chip
;-------------------------------------------------------------------------------
; WARNING: This erases EVERYTHING including WDC firmware!
;          Only use if you have an external programmer!
; Outputs:
;   Carry = 0 if success, 1 if failed
;===============================================================================
FLASH_ERASE_CHIP:
        ; Erase unlock sequence
        lda     #$AA
        sta     $D555
        lda     #$55
        sta     $AAAA
        lda     #$80
        sta     $D555
        lda     #$AA
        sta     $D555
        lda     #$55
        sta     $AAAA
        
        ; Chip erase command
        lda     #$10            ; $10 = chip erase (vs $30 = sector)
        sta     $D555
        
        ; Wait ~100ms
        ; ... (toggle bit polling)
        rts
```

### Chip Erase Time

| Parameter | Min | Typ | Max |
| --------- | --- | --- | --- |
| Chip Erase | - | 100ms | 200ms |

That's up to **1.6 million** CPU cycles at 8MHz!

---

## Completion Detection

### Toggle Bit (DQ6)

During programming or erasing, bit 6 (DQ6) **toggles** on each read:

```text
While busy:    Read 1: %x1xxxxxx
               Read 2: %x0xxxxxx
               Read 3: %x1xxxxxx    ← Toggling!
               ...

When done:     Read 1: %x0xxxxxx
               Read 2: %x0xxxxxx    ← Same = complete!
```

Assembly:

```asm
; Wait for Flash operation to complete using toggle bit
@wait:  lda     (ADDR_LO)       ; Read once
        cmp     (ADDR_LO)       ; Read again and compare
        bne     @wait           ; Different = still busy
        ; Done!
```

### Data Polling (DQ7)

Alternatively, bit 7 shows the complement of the programmed data until done:

```text
Programming $80 (%10000000):
While busy:    Read: %0xxxxxxx    ← DQ7 inverted!
When done:     Read: %10000000    ← DQ7 matches
```

### Timeout Method

For simplicity, you can also just wait:

```asm
; Simple delay for byte program (~20µs at 8MHz = 160 cycles)
        ldx     #32             ; 32 × 5 cycles = 160 cycles
@delay: dex
        bne     @delay
```

---

## The RAM Execution Problem

### Why Flash Code Can't Program Flash

Here's a critical issue: **code running from Flash cannot program Flash!**

```text
Problem Scenario:

┌─────────────────────────────────────────────────────────────┐
│ Flash ROM ($8000-$FFFF)                                     │
│                                                             │
│ FLASH_PROGRAM:                                              │
│         lda     #$AA                                        │
│         sta     $D555      ; ← Flash is now in command mode │
│         lda     #$55       ; ← This READ fails!             │
│         ...                ;   Flash is busy, returns junk! │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

When you write the unlock sequence, the Flash chip enters **command mode**. It stops responding to normal reads until the operation completes. But your code is *in Flash* - the CPU can't fetch the next instruction!

### The Solution: Run from RAM

The firmware copies flash programming routines to RAM before executing them:

```text
Step 1: Copy routine to RAM
┌──────────────┐           ┌──────────────┐
│ Flash ROM    │           │ RAM          │
│              │  Copy     │              │
│ FLASH_PROG   │ ══════►   │ $0200        │
│ (20 bytes)   │           │ (20 bytes)   │
└──────────────┘           └──────────────┘

Step 2: Execute from RAM
┌──────────────┐           ┌──────────────┐
│ Flash ROM    │           │ RAM          │
│              │           │              │
│ (busy!)      │ ◄──────   │ JSR $0200    │
│              │  programs │ FLASH_PROG:  │
│              │           │ sta $D555... │
└──────────────┘           └──────────────┘

RAM keeps running while Flash is busy!
```

### Copy Routine Example

```asm
;===============================================================================
; SETUP_FLASH_ROUTINE - Copy Flash programming code to RAM
;-------------------------------------------------------------------------------
; This must be called before any Flash operations!
;===============================================================================
SETUP_FLASH_ROUTINE:
        ldx     #FLASH_CODE_SIZE-1
@copy:  lda     FLASH_CODE_ROM,x    ; Read from ROM
        sta     FLASH_CODE_RAM,x    ; Write to RAM
        dex
        bpl     @copy
        rts

FLASH_CODE_RAM = $0200              ; Where to put it in RAM

; The actual routine in ROM (will be copied)
FLASH_CODE_ROM:
        ; ... flash programming code ...
FLASH_CODE_SIZE = * - FLASH_CODE_ROM
```

---

## Bank Switching During Programming

### The Challenge

Flash is 128KB, but only 32KB is visible at a time. To program Bank 1 while running firmware from Bank 3:

1. Code must be in RAM (as discussed)
2. Switch to target bank
3. Program
4. Switch back to Bank 3

### Complete Flow

```text
┌─────────────────────────────────────────────────────────────────────┐
│                    Programming Bank 1 from Bank 3                    │
└─────────────────────────────────────────────────────────────────────┘

Initial state:
┌──────────┐  ┌──────────┐
│ Bank 3   │  │   RAM    │
│ (active) │  │          │
│          │  │ Flash    │
│ Monitor  │  │ routine  │
│ running  │  │ copied   │
└──────────┘  └──────────┘

Step 1: Switch to Bank 1
┌──────────┐  ┌──────────┐
│ Bank 1   │  │   RAM    │
│ (active) │  │          │
│          │  │ Code     │
│ Target   │◄─┤ running  │
│ data     │  │ here!    │
└──────────┘  └──────────┘

Step 2: Program bytes
┌──────────┐  ┌──────────┐
│ Bank 1   │  │   RAM    │
│ (busy)   │  │          │
│          │◄─┤ Sends    │
│ Being    │  │ commands │
│ written  │  │          │
└──────────┘  └──────────┘

Step 3: Switch back to Bank 3
┌──────────┐  ┌──────────┐
│ Bank 3   │  │   RAM    │
│ (active) │  │          │
│          │  │ Returns  │
│ Monitor  │◄─┤ control  │
│ resumes  │  │          │
└──────────┘  └──────────┘
```

### Code Example

```asm
;===============================================================================
; PROGRAM_TO_BANK - Program data to a different bank
;-------------------------------------------------------------------------------
; Inputs:
;   A = Target bank (0-2, NOT 3!)
;   X/Y = Start address (low/high)
;   DATA_PTR = Pointer to data in RAM
;   DATA_LEN = Number of bytes
; Note:
;   Entire routine runs from RAM!
;===============================================================================
PROGRAM_TO_BANK:
        sta     TARGET_BANK     ; Save target bank
        stx     DEST_LO
        sty     DEST_HI
        
        ; Disable interrupts (critical section!)
        sei
        
        ; Save current bank (should be 3)
        lda     VIA2_PCR
        sta     SAVED_PCR
        
        ; Switch to target bank
        lda     VIA2_PCR
        and     #$EE            ; Clear bank bits
        ora     TARGET_BANK_BITS
        sta     VIA2_PCR
        
        ; Program loop
        ldy     #$00
@loop:  lda     (DATA_PTR),y    ; Get byte from RAM
        jsr     FLASH_BYTE_RAM  ; Program it (in RAM!)
        bcs     @error          ; Check for error
        iny
        cpy     DATA_LEN
        bne     @loop
        
        ; Success - switch back to Bank 3
        lda     SAVED_PCR
        sta     VIA2_PCR
        cli                     ; Re-enable interrupts
        clc                     ; Success
        rts
        
@error:
        lda     SAVED_PCR
        sta     VIA2_PCR        ; Restore bank even on error!
        cli
        sec                     ; Error
        rts
```

---

## Common Pitfalls

### Pitfall 1: Programming Without Erasing

```asm
; WRONG - Trying to change $AA to $55
; Current value: $AA = %10101010
; Target value:  $55 = %01010101  ← Needs 0→1 changes!

; This will NOT work! Flash can only do 1→0.
; Result: $AA AND $55 = $00 (both bits that are 0 stay 0)

; CORRECT - Erase first
        jsr     FLASH_ERASE_SECTOR  ; Now all $FF
        ; Then program $55 - works!
```

### Pitfall 2: Running Flash Code

```asm
; WRONG - This code is in Flash!
FLASH_WRITE:                    ; Located at $9000 in ROM
        lda     #$AA
        sta     $D555           ; Flash enters command mode
        lda     #$55            ; ← CPU tries to fetch from Flash
        ; CRASH! Flash is busy, returns garbage opcode

; CORRECT - Copy to RAM first, then JSR to RAM
        jsr     COPY_TO_RAM
        jsr     FLASH_WRITE_RAM ; Execute from RAM
```

### Pitfall 3: Forgetting Bank Switch

```asm
; WRONG - Programming to "Bank 1" but forgot to switch
        ; Still in Bank 3!
        lda     #$AA
        sta     $D555           ; This programs Bank 3!
        ; You just corrupted the firmware!

; CORRECT - Always verify bank before programming
        lda     VIA2_PCR        ; Check current bank
        and     #$11            ; Isolate bank bits
        cmp     #$01            ; Bank 1?
        bne     @wrong_bank
```

### Pitfall 4: Interrupts During Programming

```asm
; WRONG - Interrupt fires during Flash operation
        sta     $D555           ; Start command...
        ; IRQ! Handler in ROM tries to execute...
        ; ROM is busy! System crashes.

; CORRECT - Always disable interrupts
        sei                     ; Disable IRQ
        ; ... flash operations ...
        cli                     ; Re-enable IRQ
```

---

## Safety Checklist

Before programming Flash:

- [ ] **Erased?** - Target area must be $FF
- [ ] **In RAM?** - Programming code must run from RAM
- [ ] **Right bank?** - Verify bank selection before write
- [ ] **Interrupts off?** - `SEI` before, `CLI` after
- [ ] **NOT Bank 3?** - Never erase/program the firmware bank!
- [ ] **Verified?** - Read back and compare after programming

---

## Summary

Key points about Flash programming:

| Concept | Detail |
| ------- | ------ |
| **Chip** | SST39SF040 (128KB used on SXB) |
| **Sector size** | 4KB (smallest erasable unit) |
| **Erase state** | All bytes = $FF after erase |
| **Programming rule** | Can only change 1→0 |
| **Unlock sequence** | $AA→$5555, $55→$2AAA |
| **Byte program** | Unlock, $A0→$5555, data→addr |
| **Sector erase** | Unlock, $80, unlock, $30→sector |
| **Byte program time** | ~20µs |
| **Sector erase time** | ~25ms |
| **Critical rule** | Must run from RAM! |

---

## Hands-On Exercises

### Exercise 1: Calculate Sector Address

Which sector contains address $B456?

**Hint:** Sectors are 4KB ($1000 bytes) aligned.

### Exercise 2: Program Time Calculation

How long would it take to program an entire 4KB sector with individual byte writes?

### Exercise 3: Design a Verify Routine

Write assembly code to verify that a programmed sector matches the original data.

---

**Answers:**

**Exercise 1:**

```text
$B456 is in the range $B000-$BFFF
Sector base = $B456 AND $F000 = $B000
This is sector 3 of Bank 0 (sectors 0-7 are $8000-$FFFF)

To erase: Write $30 to any address in $B000-$BFFF
```

**Exercise 2:**

```text
4KB = 4,096 bytes
20µs per byte (typical)
4,096 × 20µs = 81,920µs = ~82ms

Compare to sector erase (25ms) - erasing is much faster
than programming the whole sector byte by byte!
```

**Exercise 3:**

```asm
; Verify programmed data matches source
; X/Y = Flash address, DATA_PTR = source data
VERIFY_SECTOR:
        stx     FLASH_LO
        sty     FLASH_HI
        ldy     #$00
        ldx     #$10            ; 16 pages = 4KB
        
@loop:  lda     (FLASH_LO),y    ; Read from Flash
        cmp     (DATA_PTR),y    ; Compare to source
        bne     @error          ; Mismatch!
        iny
        bne     @loop           ; Next byte in page
        
        inc     FLASH_HI        ; Next page
        inc     DATA_PTR+1
        dex
        bne     @loop           ; More pages?
        
        clc                     ; All match!
        rts
@error:
        sec                     ; Verification failed
        rts
```

---

## Next Steps

- [ROM Banking](rom-banking.md) - Bank switching details
- [Monitor Commands](../architecture/monitor-commands.md) - How firmware uses Flash
- [Boot Sequence](../architecture/boot-sequence.md) - System startup from Flash

---

📚 **Related Documentation:**

- [SST39SF040 Datasheet](../../datasheets/SST39SFXXXA.pdf) - Official Flash documentation
- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [W65C02SXB Schematic](../../datasheets/W65C02SXB-schematic.pdf) - Flash connections
