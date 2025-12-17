# Interrupt Flow

## Introduction

Interrupts are one of the most powerful features of the 65C02 processor. They allow external hardware (or software via `BRK`) to pause whatever the CPU is doing, handle an urgent task, and then resume exactly where it left off.

The W65C02SXB firmware implements a **clever two-level interrupt system**:

1. **Hardware vectors** in ROM point to simple handlers
2. **Indirect vectors** in RAM allow runtime redirection

This architecture lets you customize interrupt handling without modifying ROM!

In this document, we'll explore:

- How the 65C02 responds to interrupts
- The firmware's interrupt vector table
- The indirect vector mechanism
- How to install your own interrupt handlers

## Prerequisites

Before diving in, you should understand:

- [Registers](../concepts/registers.md) - Especially the Status Register (P)
- [The Stack](../concepts/stack.md) - How data is pushed/pulled
- Basic assembly instructions (`JMP`, `JSR`, `RTI`)

## The Three Interrupt Types

The 65C02 has three types of interrupts:

| Type | Trigger | Vector | Maskable | Use Case |
|------|---------|--------|----------|----------|
| **RESET** | Power-on, reset button | $FFFC | No | System initialization |
| **NMI** | Falling edge on NMI pin | $FFFA | No | Critical events |
| **IRQ** | Low level on IRQ pin | $FFFE | Yes | Normal interrupts |
| **BRK** | `BRK` instruction | $FFFE | Yes | Software interrupt |

### What "Maskable" Means

- **Maskable** interrupts (IRQ, BRK) can be disabled with `SEI` (Set Interrupt Disable)
- **Non-maskable** interrupts (NMI, RESET) cannot be disabled - they always work

```text
Status Register (P):
+---+---+---+---+---+---+---+---+
| N | V | - | B | D | I | Z | C |
+---+---+---+---+---+---+---+---+
                    ^
                    |
                    Interrupt Disable flag
                    
I = 0: IRQ enabled
I = 1: IRQ disabled (masked)
```

## The Interrupt Response Sequence

When an interrupt occurs, the CPU performs these steps **automatically**:

```text
Interrupt Response (7 cycles):

1. Finish current instruction
2. Push PC high byte to stack
3. Push PC low byte to stack  
4. Push Status Register (P) to stack
5. Set I flag (disable further IRQs)
6. Load PC from appropriate vector
7. Begin executing interrupt handler

Stack after interrupt:
        +--------+
SP+3 -> | PC Hi  | <- Return address (high)
        +--------+
SP+2 -> | PC Lo  | <- Return address (low)
        +--------+
SP+1 -> |   P    | <- Status at time of interrupt
        +--------+
  SP -> | (free) |
        +--------+
```

### Visual Timeline

```text
Instruction executing: LDA $1234
                       ↓
IRQ pin goes LOW ------+
                       |
                       v
+------------------+---+---+---+---+---+---+---+---+
| AD | 34 | 12 | @ | @ | @ | @ | JMP handler...   |
+------------------+---+---+---+---+---+---+---+---+
 ^                   ^   ^   ^   ^
 |                   |   |   |   |
 LDA instruction     |   |   |   Load vector into PC
 completes           |   |   Set I flag
                     |   Push P
                     Push PC

@ = internal cycles (stack operations)
```

## Hardware Vectors in ROM

The 65C02 reads interrupt vectors from fixed ROM addresses:

```text
Vector Table ($FFFA-$FFFF):

$FFFA-$FFFB: NMI Vector    -> $8104
$FFFC-$FFFD: RESET Vector  -> $8115
$FFFE-$FFFF: IRQ/BRK Vector -> $8100

Memory Layout:
         $FFFA  $FFFB  $FFFC  $FFFD  $FFFE  $FFFF
        +------+------+------+------+------+------+
        |  $04 |  $81 |  $15 |  $81 |  $00 |  $81 |
        +------+------+------+------+------+------+
           ^      ^      ^      ^      ^      ^
           |      |      |      |      |      |
           +--NMI-+      +RESET-+      +-IRQ/BRK-+
           $8104         $8115         $8100
```

### Source Code

📁 [src/main.s](../../src/main.s) - `VECTORS` segment

```asm
        .segment "VECTORS"
        
        .word   NMI_HANDLER             ; $FFFA-$FFFB: NMI vector
        .word   RESET_HANDLER           ; $FFFC-$FFFD: RESET vector
        .word   IRQ_HANDLER             ; $FFFE-$FFFF: IRQ/BRK vector
```

The `.word` directive stores a 16-bit address in little-endian format (low byte first).

## The Interrupt Handlers

### IRQ_HANDLER ($8100)

```asm
IRQ_HANDLER:
        jmp     ($7E70)                 ; $8100: IRQ via indirect vector
        nop                             ; $8103: Padding
```

This is beautifully simple - just **3 bytes**! Instead of handling the interrupt directly, it performs an **indirect jump** through RAM address $7E70.

### NMI_HANDLER ($8104)

```asm
NMI_HANDLER:
        jmp     ($7E72)                 ; $8104: NMI via indirect vector
        nop                             ; $8107: Padding
```

Same pattern - indirect jump through $7E72.

### Understanding Indirect Jumps

The `JMP ($addr)` instruction is an **indirect jump**:

```text
Direct Jump:        JMP $8404
                    
                    Go directly to $8404
                    
Indirect Jump:      JMP ($7E70)
                    
                    1. Read low byte from $7E70
                    2. Read high byte from $7E71
                    3. Jump to that address
                    
Example:
$7E70 contains: $04
$7E71 contains: $84
                    
JMP ($7E70) → JMP $8404
```

This indirection is the key to the firmware's flexibility!

## The Indirect Vector System

### RAM Vector Locations

```text
Zero-Page Extended Area ($7E70-$7E73):

$7E70-$7E71: IRQ indirect vector  (default: $8404)
$7E72-$7E73: NMI indirect vector  (default: $841E)

+--------+--------+--------+--------+
| $7E70  | $7E71  | $7E72  | $7E73  |
+--------+--------+--------+--------+
|  $04   |  $84   |  $1E   |  $84   |
+--------+--------+--------+--------+
    ^        ^        ^        ^
    |        |        |        |
    +--IRQ---+        +--NMI---+
    → $8404           → $841E
```

### Initialization in SAVE_CPU_STATE

The firmware initializes these vectors during boot:

📁 [src/main.s](../../src/main.s) - lines 193-202

```asm
        ; Set up IRQ/NMI indirect jump vectors
        lda     #$04
        sta     $7E70                   ; $8193: IRQ low = $04
        lda     #$84
        sta     $7E71                   ; $8198: IRQ high = $84 -> $8404
        
        lda     #$1E
        sta     $7E72                   ; $819D: NMI low = $1E
        lda     #$84
        sta     $7E73                   ; $81A2: NMI high = $84 -> $841E
```

### Why Use Indirect Vectors?

```text
Without Indirect Vectors:
+--------+                    +-------------+
| ROM    |                    | Your Code   |
| Vector |-----> Fixed -----> | Must modify |
| $FFFE  |       $8100        | ROM to      |
+--------+                    | change!     |
                              +-------------+

With Indirect Vectors:
+--------+      +---------+      +-------------+
| ROM    |      | RAM     |      | Your Code   |
| Vector |----> | $7E70   |----> | Just change |
| $FFFE  |      | Vector  |      | RAM values! |
+--------+      +---------+      +-------------+
    |               |
    v               v
  Fixed          Modifiable
  $8100          at runtime
```

Benefits:

1. **No ROM modification needed** - Change handlers by writing to RAM
2. **Runtime flexibility** - Switch handlers on the fly
3. **Debugging** - Insert breakpoint handlers easily
4. **Chaining** - Your handler can call the original

## Complete Interrupt Flow

Let's trace through a complete IRQ:

```text
IRQ Flow Diagram:

    External Device
         |
         | IRQ pin goes LOW
         v
+------------------+
|    65C02 CPU     |
|                  |
| 1. Finish instr  |
| 2. Push PC, P    |
| 3. Set I flag    |
| 4. Load $FFFE    |
+--------+---------+
         |
         | PC = $8100
         v
+------------------+
|   IRQ_HANDLER    |
|      $8100       |
|                  |
| JMP ($7E70)      |
+--------+---------+
         |
         | Read $7E70-$7E71
         | = $8404
         v
+------------------+
|  Actual Handler  |
|      $8404       |
|                  |
| (Default or      |
|  custom handler) |
|       ...        |
|      RTI         |
+--------+---------+
         |
         | Restore P, PC
         v
+------------------+
|  Original Code   |
|  Resumes Here    |
+------------------+
```

### Timing Breakdown

```text
Event                          Cycles
--------------------------------
Interrupt recognized             -
Finish current instruction      1-7 (varies)
Push PCH                          1
Push PCL                          1
Push P                            1
Set I, fetch vector low           1
Fetch vector high                 1
JMP ($7E70) execute               5
Handler code                    ...
RTI                               6
--------------------------------
Minimum overhead: ~17 cycles + handler
```

## Installing Custom Interrupt Handlers

### Basic Pattern

To install your own IRQ handler:

```asm
;===============================================================================
; Install custom IRQ handler
;===============================================================================
install_my_irq:
        sei                     ; Disable interrupts during setup
        
        ; Point IRQ vector to our handler
        lda     #<my_irq_handler
        sta     $7E70           ; Low byte
        lda     #>my_irq_handler
        sta     $7E71           ; High byte
        
        cli                     ; Re-enable interrupts
        rts

;===============================================================================
; Custom IRQ handler
;===============================================================================
my_irq_handler:
        pha                     ; Save A
        phx                     ; Save X (65C02)
        phy                     ; Save Y (65C02)
        
        ; --- Your interrupt code here ---
        
        ; Example: Toggle an LED on VIA1 Port B
        lda     VIA1_ORB
        eor     #$01            ; Toggle bit 0
        sta     VIA1_ORB
        
        ; --- End of your code ---
        
        ply                     ; Restore Y
        plx                     ; Restore X
        pla                     ; Restore A
        rti                     ; Return from interrupt
```

### Chaining to Original Handler

Sometimes you want to extend, not replace, the default handler:

```asm
;===============================================================================
; Chained IRQ handler
;===============================================================================
; First, save the original vector
original_irq:   .word   $0000

install_chained:
        sei
        
        ; Save original vector
        lda     $7E70
        sta     original_irq
        lda     $7E71
        sta     original_irq+1
        
        ; Install our handler
        lda     #<chained_handler
        sta     $7E70
        lda     #>chained_handler
        sta     $7E71
        
        cli
        rts

chained_handler:
        pha
        
        ; Do our custom processing first
        inc     $00             ; Example: increment counter
        
        pla
        
        ; Jump to original handler
        jmp     (original_irq)  ; It will do RTI for us
```

## Default Handlers Analysis

### Default IRQ Handler ($8404)

The firmware's default IRQ handler at $8404 typically:

1. Checks which device caused the interrupt
2. Handles VIA timer interrupts for timing
3. Services USB FIFO interrupts if enabled
4. Acknowledges the interrupt source

### Default NMI Handler ($841E)

The NMI handler at $841E is typically used for:

1. Emergency stops or resets
2. Debugger break-in functionality
3. Critical error handling

## IRQ vs BRK: Distinguishing Them

Both IRQ and BRK use the same vector ($FFFE), but you can tell them apart:

```asm
;===============================================================================
; Handler that distinguishes IRQ from BRK
;===============================================================================
irq_brk_handler:
        pha                     ; Save A
        phx                     ; Save X
        
        ; Check the B flag in saved status
        tsx                     ; Get stack pointer
        lda     $0103,x         ; Read saved P (3 bytes up)
        and     #$10            ; Mask B flag (bit 4)
        bne     @is_brk         ; Branch if BRK
        
@is_irq:
        ; Handle hardware IRQ
        ; ...
        bra     @done
        
@is_brk:
        ; Handle software BRK
        ; Note: PC on stack points to BRK+2, not BRK+1
        ; ...
        
@done:
        plx
        pla
        rti
```

```text
Stack after IRQ:           Stack after BRK:
+--------+                 +--------+
| PC Hi  |                 | PC Hi  | (points to BRK+2)
+--------+                 +--------+
| PC Lo  |                 | PC Lo  |
+--------+                 +--------+
|   P    | B=0             |   P    | B=1
+--------+                 +--------+
```

## Interrupt Priority

The 65C02 has implicit interrupt priority:

```text
Priority (highest to lowest):

1. RESET  - Cannot be interrupted, always runs
2. NMI    - Cannot be masked, interrupts IRQ handlers
3. IRQ    - Can be masked with SEI

Note: NMI can interrupt an IRQ handler!
      IRQ cannot interrupt an NMI handler (I flag is set).
```

### NMI Edge-Triggered vs IRQ Level-Triggered

```text
NMI (Edge-triggered):
      ___________
HIGH            \_________  <- Interrupt triggered here
                  LOW        (on falling edge only)


IRQ (Level-triggered):
      ___________
HIGH            \_________  <- Interrupt continuous
                  LOW        while held LOW
```

## Duplicate Vectors ($8108, $810C)

The firmware includes duplicate indirect jumps:

```asm
        jmp     ($7E70)                 ; $8108: IRQ duplicate
        nop                             ; $810B: Padding
        jmp     ($7E72)                 ; $810C: NMI duplicate
        nop                             ; $810F: Padding
```

These exist for:

- **Compatibility** with different ROM configurations
- **Redundancy** in case of jump table usage
- **Alignment** to 16-byte boundaries

## Summary

Key concepts from this document:

| Concept | Description |
|---------|-------------|
| **Hardware Vectors** | Fixed addresses in ROM ($FFFA-$FFFF) |
| **Indirect Vectors** | RAM pointers ($7E70-$7E73) for flexibility |
| **IRQ** | Maskable, level-triggered, shared with BRK |
| **NMI** | Non-maskable, edge-triggered |
| **RESET** | Highest priority, initializes system |
| **RTI** | Returns from interrupt, restores P and PC |

The firmware's two-level vector system provides both reliability (ROM vectors) and flexibility (RAM redirection).

## Next Steps

- [Boot Sequence](boot-sequence.md) - How RESET leads to system initialization
- [Reset Handler](../walkthroughs/reset-handler.md) - Detailed RESET_HANDLER walkthrough
- [VIA Overview](../hardware/via-overview.md) - Understanding VIA interrupts

## Hands-On Exercises

### Exercise 1: Trace the Stack

Given this scenario:

- Program running at $1234
- IRQ occurs
- Stack pointer was $FF

**Question:** Draw the stack contents after the interrupt response but before the handler runs.

### Exercise 2: Calculate Latency

If your interrupt handler takes 50 cycles and the interrupt overhead is 17 cycles, what's the maximum interrupt rate the system can handle while still leaving 50% CPU time for main code?

### Exercise 3: Write an NMI Counter

Write code to:

1. Install an NMI handler that increments a counter at $00
2. The handler should preserve all registers
3. Calculate how many bytes your handler uses

**Answers:**

**Exercise 1:**

```text
$01FD: PC high ($12)
$01FC: PC low ($34)
$01FB: Status (P)
SP now = $FA
```

**Exercise 2:**

- Total cycles per interrupt: 17 + 50 = 67 cycles
- At 8MHz, one interrupt = 67 / 8,000,000 = 8.375 µs
- For 50% CPU availability: max 50% / 8.375µs = ~59,700 interrupts/second

**Exercise 3:**

```asm
nmi_handler:
        pha             ; 1 byte
        inc     $00     ; 2 bytes
        pla             ; 1 byte
        rti             ; 1 byte
                        ; Total: 5 bytes
```

---

📚 **Related Documentation:**

- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [VIA Datasheet](../../datasheets/w65c22.pdf) - VIA interrupt details
