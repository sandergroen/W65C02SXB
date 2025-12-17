# The Stack

## Introduction

The **stack** is a special area of memory that works like a stack of plates: the last item you put on is the first one you take off. This "Last In, First Out" (LIFO) behavior is fundamental to how the 65C02 handles subroutine calls and temporary storage.

Understanding the stack is crucial for reading assembly code - every `JSR` and `RTS` depends on it!

## Prerequisites

- [65C02 Registers](registers.md) - especially the Stack Pointer (SP)
- Basic understanding of memory addresses

## How the Stack Works

### Location in Memory

The stack lives in **Page 1** of memory: addresses $0100 to $01FF. That's 256 bytes total.

```text
        $01FF ┌─────────────┐ ◄── Stack starts here (top)
              │             │
              │   Stack     │
              │   grows     │
              │   downward  │
              │      ↓      │
        SP ──►├─────────────┤ ◄── Current top of stack
              │   (free)    │
              │             │
        $0100 └─────────────┘ ◄── Stack ends here (bottom)
```

### The Stack Pointer (SP)

The **Stack Pointer** is an 8-bit register that points to the next free location. When the CPU starts, SP is typically set to $FF.

The full address is always $01XX where XX is the value in SP.

| SP Value | Full Stack Address |
|----------|-------------------|
| $FF | $01FF |
| $FE | $01FE |
| $10 | $0110 |

### Push and Pull Operations

**PUSH** (store to stack):

1. Store the value at address $0100 + SP
2. Decrement SP

**PULL** (load from stack):

1. Increment SP
2. Load the value from address $0100 + SP

```text
Before PUSH $42:           After PUSH $42:
    ┌───────┐                  ┌───────┐
$FE │       │              $FE │  $42  │ ◄── Value stored
    ├───────┤                  ├───────┤
$FF │ (top) │ ◄─ SP        $FF │ (old) │
    └───────┘                  └───────┘
    SP = $FF                   SP = $FE ◄── SP decremented
```

---

## Stack Instructions

### Push Instructions

| Instruction | Meaning | Bytes Pushed |
|-------------|---------|--------------|
| `PHA` | Push Accumulator | 1 byte |
| `PHX` | Push X (65C02 only) | 1 byte |
| `PHY` | Push Y (65C02 only) | 1 byte |
| `PHP` | Push Processor Status | 1 byte |

### Pull Instructions

| Instruction | Meaning | Bytes Pulled |
|-------------|---------|--------------|
| `PLA` | Pull to Accumulator | 1 byte |
| `PLX` | Pull to X (65C02 only) | 1 byte |
| `PLY` | Pull to Y (65C02 only) | 1 byte |
| `PLP` | Pull to Processor Status | 1 byte |

### Code Example: Saving and Restoring Registers

```asm
; Save all registers before doing something destructive
        pha                     ; Save A
        phx                     ; Save X
        phy                     ; Save Y
        
        ; ... do work that modifies A, X, Y ...
        
        ; Restore in REVERSE order!
        ply                     ; Restore Y
        plx                     ; Restore X
        pla                     ; Restore A
```

⚠️ **Important:** You must pull in the *reverse order* of pushing!

---

## JSR and RTS - Subroutine Calls

### How JSR Works

`JSR` (Jump to SubRoutine) does two things:

1. Pushes the return address onto the stack (2 bytes)
2. Jumps to the subroutine

```asm
        jsr     MY_ROUTINE      ; Call subroutine
        ; ... execution continues here after RTS
```

The return address is the address of the JSR instruction + 2 (pointing to the last byte of the JSR instruction, not the next instruction - RTS adds 1).

### How RTS Works

`RTS` (Return from Subroutine):

1. Pulls 2 bytes from the stack
2. Adds 1 to get the correct return address
3. Jumps to that address

### Visual Example

```asm
$8115:  JSR $811B           ; Call SAVE_CPU_STATE
$8118:  JMP $81A9           ; Next instruction (return point)
```

Before `JSR`:

```text
        Stack                   PC = $8115
    ┌───────────┐               SP = $FF
$FD │           │
$FE │           │
$FF │   (top)   │ ◄─ SP
    └───────────┘
```

After `JSR $811B`:

```text
        Stack                   PC = $811B (jumped!)
    ┌───────────┐               SP = $FD
$FD │   (top)   │ ◄─ SP
$FE │    $17    │ ◄── Low byte of return address
$FF │    $81    │ ◄── High byte of return address
    └───────────┘
    
    Return address stored: $8117 (JSR adds 1 later in RTS)
```

After `RTS` at end of subroutine:

```text
        Stack                   PC = $8118 (returned!)
    ┌───────────┐               SP = $FF
$FD │           │
$FE │           │
$FF │   (top)   │ ◄─ SP
    └───────────┘
```

---

## Real Firmware Example

From `src/main.s` - the SAVE_CPU_STATE routine:

```asm
;===============================================================================
; SAVE_CPU_STATE - Save CPU State and Detect Features
;===============================================================================
; Location: $811B
SAVE_CPU_STATE:
        pha                     ; Save A to stack
        phx                     ; Save X to stack  
        phy                     ; Save Y to stack
        php                     ; Save Processor Status
        cld                     ; Clear Decimal mode
        
        ; At this point, the stack contains:
        ;   [Return Address High]  (from JSR that called us)
        ;   [Return Address Low]
        ;   [Original A]
        ;   [Original X]
        ;   [Original Y]
        ;   [Original P]  ◄── SP points here
```

The routine pushes all registers so they can be saved to specific RAM locations for debugging.

---

## Stack State Diagram

When the firmware's `SAVE_CPU_STATE` is called from `RESET_HANDLER`:

```text
Address   Content         Meaning
─────────────────────────────────────
$01FF     $81            Return address high byte
$01FE     $17            Return address low byte  
$01FD     ??             Original A value
$01FC     ??             Original X value
$01FB     ??             Original Y value
$01FA     ??             Original P (status)
          ───            ◄── SP = $F9
$01F9     (free)
  ...
$0100     (free)
```

---

## Common Stack Patterns

### Pattern 1: Preserve Register in Subroutine

```asm
my_routine:
        pha                     ; Save A (we'll modify it)
        ; ... work with A ...
        pla                     ; Restore A
        rts
```

### Pattern 2: Local Variables on Stack

```asm
my_routine:
        pha                     ; Reserve 1 byte on stack
        tsx                     ; Get stack pointer
        ; Now $0101,x is our "local variable"
        lda     #$00
        sta     $0101,x         ; Store to local variable
        ; ... use local variable ...
        pla                     ; Clean up stack
        rts
```

### Pattern 3: Pass Parameter via Stack

```asm
        lda     #$42            ; Parameter value
        pha                     ; Put on stack
        jsr     my_routine      ; Call routine
        ; ...

my_routine:
        tsx                     ; Get stack pointer
        lda     $0103,x         ; Read parameter (skip return address)
        ; ... use parameter ...
        rts
```

---

## Summary

| Concept | Description |
|---------|-------------|
| Stack Location | $0100-$01FF (256 bytes) |
| Growth Direction | Downward (high to low addresses) |
| Stack Pointer | Points to next free location |
| PUSH | Store value, then decrement SP |
| PULL | Increment SP, then load value |
| JSR | Pushes return address, jumps |
| RTS | Pulls address, returns |

### Key Takeaways

1. The stack is **essential** for subroutine calls
2. Always **pull in reverse order** of pushing
3. The 65C02's `PHX`, `PHY`, `PLX`, `PLY` make register preservation easier
4. JSR pushes 2 bytes (return address)
5. Stack overflow happens if you push too much (SP wraps from $00 to $FF)

---

## Next Steps

- Learn [Addressing Modes](addressing-modes.md) to understand `$0101,x` syntax
- Study [Interrupts](interrupts.md) - they also use the stack!
- See how the [Reset Handler](../walkthroughs/reset-handler.md) uses the stack

---

## Hands-on Exercise

Trace through this code. What value is in A at the end?

```asm
        lda     #$11
        pha
        lda     #$22
        pha
        lda     #$33
        pla
        pla
```

**Answer:**

1. `LDA #$11` - A = $11
2. `PHA` - Push $11, A still = $11
3. `LDA #$22` - A = $22
4. `PHA` - Push $22, A still = $22
5. `LDA #$33` - A = $33
6. `PLA` - Pull $22 into A, A = $22
7. `PLA` - Pull $11 into A, A = **$11**

Answer: A = $11
