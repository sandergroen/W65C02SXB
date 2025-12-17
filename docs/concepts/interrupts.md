# Interrupts: IRQ, NMI, and BRK

## Introduction

Imagine you're reading a book when suddenly your phone rings. You:

1. Mark your place in the book (save your state)
2. Answer the phone (handle the interrupt)
3. Hang up and return to reading (resume where you left off)

That's exactly how **interrupts** work on the 65C02! They allow the CPU to
pause what it's doing, handle an urgent event, and then resume the original
task—all automatically.

```text
Normal Program Flow:                With Interrupt:
┌──────────────┐                   ┌──────────────┐
│ Instruction 1│                   │ Instruction 1│
├──────────────┤                   ├──────────────┤
│ Instruction 2│                   │ Instruction 2│
├──────────────┤                   ├──────────────┤◄─── Interrupt occurs!
│ Instruction 3│                   │   (save PC)  │
├──────────────┤                   │   (save P)   │
│ Instruction 4│                   │   Jump to    │
│      ...     │                   │   Handler    │────┐
└──────────────┘                   ├──────────────┤    │
                                   │ Handle event │◄───┘
                                   ├──────────────┤
                                   │     RTI      │────┐
                                   ├──────────────┤    │
                                   │ Instruction 3│◄───┘ Resume!
                                   │      ...     │
                                   └──────────────┘
```

In this guide, you'll learn:

- The three types of interrupts: IRQ, NMI, and BRK
- How the CPU saves and restores state automatically
- Where interrupt vectors are located
- How the W65C02SXB firmware handles interrupts
- Best practices for writing interrupt handlers

---

## Prerequisites

Before reading this guide, you should understand:

- [65C02 Registers](registers.md) - Especially the P (Processor Status) register
- [The Stack](stack.md) - Interrupts push data onto the stack
- [Memory Map](../architecture/memory-map.md) - Where vectors and RAM are located

---

## The Three Interrupt Types

The 65C02 has three distinct interrupt mechanisms:

| Type | Name | Trigger | Maskable? | Vector Address |
|------|------|---------|-----------|----------------|
| **IRQ** | Interrupt Request | Hardware signal (pin low) | Yes (I flag) | $FFFE-$FFFF |
| **NMI** | Non-Maskable Interrupt | Hardware signal (edge) | No | $FFFA-$FFFB |
| **BRK** | Break | `BRK` instruction | Yes (I flag) | $FFFE-$FFFF |

### Understanding "Maskable"

- **Maskable** (IRQ, BRK): Can be disabled by setting the I flag (`SEI`)
- **Non-maskable** (NMI): Always happens, cannot be ignored

```asm
; Disable IRQ interrupts
        SEI                     ; Set Interrupt Disable flag
        ; ... critical code that must not be interrupted ...
        CLI                     ; Clear Interrupt Disable flag
```

---

## Interrupt Vectors

The CPU needs to know **where** to jump when an interrupt occurs. This
information is stored in the **interrupt vector table** at the very end
of memory:

```text
┌─────────────────────────────────────────────────────────┐
│              Interrupt Vector Table                      │
├───────────┬───────────┬────────────────────────────────┤
│  Address  │  Vector   │  W65C02SXB Firmware Value      │
├───────────┼───────────┼────────────────────────────────┤
│ $FFFA-FB  │   NMI     │  $8104                         │
│ $FFFC-FD  │  RESET    │  $8115                         │
│ $FFFE-FF  │  IRQ/BRK  │  $8100                         │
└───────────┴───────────┴────────────────────────────────┘
```

Each vector is a 16-bit address stored in little-endian format:

```text
$FFFA: $04 ─┐
$FFFB: $81 ─┴─► NMI handler at $8104

$FFFC: $15 ─┐
$FFFD: $81 ─┴─► RESET handler at $8115

$FFFE: $00 ─┐
$FFFF: $81 ─┴─► IRQ/BRK handler at $8100
```

---

## How Interrupts Work: Step by Step

### What the CPU Does Automatically

When an interrupt occurs, the CPU performs these steps **automatically**:

```text
Interrupt Sequence (7 cycles):
┌────────────────────────────────────────────────────────┐
│ 1. Finish current instruction                          │
│ 2. Push PCH (Program Counter High) to stack            │
│ 3. Push PCL (Program Counter Low) to stack             │
│ 4. Push P (Processor Status) to stack                  │
│ 5. Set I flag (disable further IRQs)                   │
│ 6. Clear D flag (65C02 only - ensures binary mode)     │
│ 7. Load PC from appropriate vector                     │
│ 8. Begin executing handler                             │
└────────────────────────────────────────────────────────┘
```

### Stack After Interrupt

After an interrupt, the stack contains the return information:

```text
Stack after IRQ/NMI:
         ┌───────────────┐
$01FD    │ Processor (P) │ ◄── SP points here
         ├───────────────┤
$01FE    │   PCL (low)   │
         ├───────────────┤
$01FF    │   PCH (high)  │
         └───────────────┘

Return address = PC of next instruction to execute
```

### Returning from an Interrupt: RTI

The `RTI` (Return from Interrupt) instruction reverses the process:

```asm
;===============================================================================
; RTI - Return from Interrupt
;===============================================================================
; What RTI does (6 cycles):
;   1. Pull P from stack (restores all flags!)
;   2. Pull PCL from stack
;   3. Pull PCH from stack
;   4. Resume execution at the pulled address
;
; Unlike RTS, RTI does NOT add 1 to the return address
;===============================================================================
```

**Critical difference from RTS:**

| Instruction | Pulls from Stack | Adjusts PC? |
|-------------|------------------|-------------|
| `RTS` | PCL, PCH only | Yes (+1) |
| `RTI` | P, PCL, PCH | No |

---

## IRQ: Interrupt Request

### What Triggers IRQ?

The IRQ pin on the CPU is active-low. When any device pulls it low, and the
I flag is clear, an IRQ occurs.

On the W65C02SXB, IRQ can come from:

- VIA1 or VIA2 timer interrupts
- VIA CA1/CB1 edge detection
- ACIA receive/transmit ready
- External signals on expansion headers

### IRQ Handling in the Firmware

The W65C02SXB firmware uses an **indirect vector** for flexibility:

```asm
;===============================================================================
; IRQ_HANDLER - From src/main.s
;===============================================================================
; Location: $8100
; The ROM vector at $FFFE points here
;===============================================================================
IRQ_HANDLER:
        jmp     ($7E70)                 ; Jump via RAM vector
        nop                             ; Padding
```

This clever design means:

1. ROM vector ($FFFE) always points to $8100
2. $8100 jumps through RAM vector at $7E70-$7E71
3. You can change $7E70-$7E71 to install your own handler!

### Default IRQ Target

During initialization, the firmware sets:

```asm
        lda     #$04
        sta     $7E70                   ; Low byte = $04
        lda     #$84
        sta     $7E71                   ; High byte = $84
        ; Vector now points to $8404
```

So the default IRQ handler is at **$8404**.

### Writing Your Own IRQ Handler

```asm
;===============================================================================
; Installing a Custom IRQ Handler
;===============================================================================

install_my_irq:
        SEI                             ; Disable IRQ during setup!

        ; Point vector to our handler
        LDA #<my_irq_handler
        STA $7E70
        LDA #>my_irq_handler
        STA $7E71

        CLI                             ; Re-enable IRQ
        RTS

my_irq_handler:
        ; Save registers we'll use
        PHA
        PHX
        PHY

        ; --- Your interrupt code here ---
        ; Check which device caused the interrupt
        ; Handle it
        ; Clear the interrupt source!

        ; Restore registers
        PLY
        PLX
        PLA

        RTI                             ; Return from interrupt
```

**Important:** Always clear the interrupt source, or the IRQ will trigger
again immediately after RTI!

---

## NMI: Non-Maskable Interrupt

### What Makes NMI Special?

NMI cannot be disabled—it **always** interrupts the CPU. This makes it
suitable for critical events like:

- Power failure detection
- Emergency shutdown
- Real-time clock ticks
- Debugger break-in

### NMI is Edge-Triggered

Unlike IRQ (level-triggered), NMI responds to the **falling edge** of the
NMI pin:

```text
IRQ (level-triggered):         NMI (edge-triggered):
     ▼ IRQ active while low         ▼ NMI triggers on edge only
  ───┐                           ───┐
     │                              │
     │   IRQ! IRQ! IRQ!             │   NMI!
     │                              │
     └───────────────────           └───────────────────
```

### NMI Handling in the Firmware

Same pattern as IRQ—indirect through RAM:

```asm
;===============================================================================
; NMI_HANDLER - From src/main.s
;===============================================================================
; Location: $8104
; The ROM vector at $FFFA points here
;===============================================================================
NMI_HANDLER:
        jmp     ($7E72)                 ; Jump via RAM vector
        nop                             ; Padding
```

Default target set during initialization:

```asm
        lda     #$1E
        sta     $7E72                   ; Low byte = $1E
        lda     #$84
        sta     $7E73                   ; High byte = $84
        ; Vector now points to $841E
```

So the default NMI handler is at **$841E**.

---

## BRK: Software Interrupt

### What is BRK?

`BRK` is a **software interrupt**—you trigger it with code, not hardware:

```asm
        BRK                             ; Trigger software interrupt
        .byte   $00                     ; Optional: signature byte
```

### BRK Uses the Same Vector as IRQ

Both BRK and IRQ jump through $FFFE-$FFFF. So how do you tell them apart?

**The B Flag!**

When the processor status is pushed to the stack:

- **IRQ**: B flag = 0 in the pushed value
- **BRK**: B flag = 1 in the pushed value

```asm
;===============================================================================
; Distinguishing BRK from IRQ
;===============================================================================
combined_handler:
        ; CPU has already pushed P, PCL, PCH to stack
        PHA                             ; Save A

        TSX                             ; Get stack pointer
        LDA $0103,X                     ; Load pushed P (3 bytes down)
        AND #$10                        ; Check B flag (bit 4)
        BNE was_brk                     ; Branch if B=1 (BRK)

        ; Handle IRQ
        JMP handle_irq

was_brk:
        ; Handle BRK
        JMP handle_brk
```

### Common Uses for BRK

1. **Debugging**: Insert breakpoints in code
2. **System calls**: Simple OS interface
3. **Error handling**: Trap into error handler

---

## The Interrupt Disable Flag (I)

The I flag in the Processor Status register controls IRQ:

| I Flag | IRQ Status |
|--------|------------|
| 0 | IRQs enabled |
| 1 | IRQs disabled (masked) |

### Instructions That Affect I

| Instruction | Effect |
|-------------|--------|
| `SEI` | Set I = 1 (disable IRQ) |
| `CLI` | Clear I = 0 (enable IRQ) |
| `PLP` | Restores I from stack |
| `RTI` | Restores I from stack |
| Interrupt | Sets I = 1 automatically |

### Critical Section Pattern

```asm
;===============================================================================
; Protecting Critical Code from Interrupts
;===============================================================================
critical_section:
        PHP                             ; Save current P (including I)
        SEI                             ; Disable interrupts

        ; --- Critical code here ---
        ; Modify shared data structures
        ; Access hardware that can't be interrupted

        PLP                             ; Restore P (restores I flag)
        RTS
```

This pattern is safe because:

- If interrupts were enabled, they get disabled then re-enabled
- If interrupts were already disabled, they stay disabled

---

## Interrupt Latency

**Latency** is the time between when an interrupt occurs and when your
handler starts executing.

### 65C02 Interrupt Latency

| Component | Cycles |
|-----------|--------|
| Finish current instruction | 1-7 |
| Interrupt sequence | 7 |
| JMP (indirect) in firmware | 6 |
| **Minimum total** | **14** |
| **Maximum total** | **20** |

At 8 MHz, this is approximately **1.75-2.5 microseconds**.

### Reducing Latency

1. **Avoid long instructions**: Some instructions take 7 cycles
2. **Keep handler code short**: Do minimal work in the handler
3. **Use direct vectors**: Skip the indirect JMP if latency is critical

---

## W65C02SXB Firmware Interrupt Architecture

The firmware uses a two-level interrupt system:

```text
┌─────────────────────────────────────────────────────────────┐
│                    Interrupt Flow                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ROM Vectors (fixed)         RAM Vectors (changeable)        │
│  ┌─────────────┐             ┌─────────────┐                │
│  │ $FFFE→$8100 │──IRQ───────►│ $7E70→$8404 │──► Handler     │
│  ├─────────────┤             ├─────────────┤                │
│  │ $FFFA→$8104 │──NMI───────►│ $7E72→$841E │──► Handler     │
│  ├─────────────┤             └─────────────┘                │
│  │ $FFFC→$8115 │──RESET──────────────────────► Init         │
│  └─────────────┘                                             │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Why Use RAM Vectors?

1. **Flexibility**: Change handlers without modifying ROM
2. **Debugging**: Debugger can intercept interrupts
3. **User programs**: Your code can install custom handlers
4. **ROM protection**: ROM can be in Flash, hard to modify

### Initialization Code

From [src/main.s](../../src/main.s), during SAVE_CPU_STATE:

```asm
        ; Set up IRQ/NMI indirect jump vectors
        lda     #$04
        sta     $7E70                   ; IRQ low = $04
        lda     #$84
        sta     $7E71                   ; IRQ high = $84 → $8404

        lda     #$1E
        sta     $7E72                   ; NMI low = $1E
        lda     #$84
        sta     $7E73                   ; NMI high = $84 → $841E
```

---

## Code Examples

### Example 1: Simple IRQ Handler

```asm
;===============================================================================
; VIA Timer IRQ Handler
;===============================================================================
; Assumes VIA1 Timer 1 is generating interrupts

timer_count:    .res 1                  ; Counter variable

timer_irq_handler:
        PHA                             ; Save A

        ; Check if it's our interrupt
        LDA VIA1_IFR                    ; Read Interrupt Flag Register
        AND #$40                        ; Check Timer 1 flag (bit 6)
        BEQ not_ours                    ; Not our interrupt

        ; Handle the interrupt
        INC timer_count                 ; Increment counter

        ; Clear the interrupt
        LDA VIA1_T1CL                   ; Reading T1CL clears the flag

not_ours:
        PLA                             ; Restore A
        RTI                             ; Return from interrupt
```

### Example 2: Installing Multiple Handlers (Chaining)

```asm
;===============================================================================
; IRQ Handler Chaining
;===============================================================================
; Allows multiple handlers by saving and calling the previous one

old_irq_vector: .res 2                  ; Storage for old vector

install_chained_handler:
        SEI

        ; Save old vector
        LDA $7E70
        STA old_irq_vector
        LDA $7E71
        STA old_irq_vector+1

        ; Install new handler
        LDA #<my_handler
        STA $7E70
        LDA #>my_handler
        STA $7E71

        CLI
        RTS

my_handler:
        PHA

        ; Check if this is our interrupt
        ; ... check hardware ...
        BNE not_mine

        ; Handle our interrupt
        ; ...

        PLA
        RTI

not_mine:
        ; Pass to previous handler
        PLA
        JMP (old_irq_vector)            ; Chain to old handler
```

### Example 3: BRK for System Calls

```asm
;===============================================================================
; Simple System Call Interface Using BRK
;===============================================================================
; Call with: LDA #function_number, BRK

brk_handler:
        ; Registers already saved by caller if needed
        TSX

        ; Get the byte after BRK (function number is in A before BRK)
        LDA $0103,X                     ; Get saved A from stack

        CMP #$00
        BEQ syscall_print
        CMP #$01
        BEQ syscall_read
        ; ... more system calls ...

        RTI

syscall_print:
        ; Print string pointed to by X,Y
        ; ...
        RTI

syscall_read:
        ; Read byte into A
        ; ...
        RTI
```

---

## Common Pitfalls

### Pitfall 1: Forgetting to Clear the Interrupt Source

```asm
; ❌ BAD: Interrupt fires again immediately after RTI
bad_handler:
        PHA
        INC counter
        PLA
        RTI                             ; IRQ still asserted!

; ✅ GOOD: Clear the interrupt source
good_handler:
        PHA
        INC counter
        LDA VIA1_T1CL                   ; Clear timer interrupt flag
        PLA
        RTI
```

### Pitfall 2: Not Saving All Modified Registers

```asm
; ❌ BAD: Corrupts X register
bad_handler:
        PHA
        LDX #$00                        ; X modified but not saved!
@loop:
        STA buffer,X
        INX
        BNE @loop
        PLA
        RTI                             ; Returns with X = 0!

; ✅ GOOD: Save all modified registers
good_handler:
        PHA
        PHX
        LDX #$00
@loop:
        STA buffer,X
        INX
        BNE @loop
        PLX
        PLA
        RTI
```

### Pitfall 3: Using CLI Before Handler is Ready

```asm
; ❌ BAD: Interrupt can occur before vector is set
bad_init:
        CLI                             ; Enable interrupts
        LDA #<handler
        STA $7E70                       ; Oops, interrupt could happen here!
        LDA #>handler
        STA $7E71
        RTS

; ✅ GOOD: Set up completely before enabling
good_init:
        SEI                             ; Ensure disabled
        LDA #<handler
        STA $7E70
        LDA #>handler
        STA $7E71
        CLI                             ; Now enable
        RTS
```

### Pitfall 4: Interrupt During Multi-Byte Update

```asm
; ❌ BAD: Interrupt can see partial update
counter_lo: .res 1
counter_hi: .res 1

bad_increment:
        INC counter_lo
        BNE @done
        INC counter_hi                  ; Interrupt here sees wrong value!
@done:
        RTS

; ✅ GOOD: Disable interrupts during update
good_increment:
        SEI
        INC counter_lo
        BNE @done
        INC counter_hi
@done:
        CLI
        RTS
```

---

## Summary

| Concept | Key Points |
|---------|------------|
| **IRQ** | Maskable hardware interrupt, level-triggered, vector at $FFFE |
| **NMI** | Non-maskable interrupt, edge-triggered, vector at $FFFA |
| **BRK** | Software interrupt, shares vector with IRQ, B flag distinguishes |
| **Vectors** | Located at $FFFA-$FFFF, contain handler addresses |
| **Auto-save** | CPU pushes PCH, PCL, P to stack automatically |
| **RTI** | Returns from interrupt, restores P and PC |
| **I Flag** | SEI disables IRQ, CLI enables IRQ |
| **Firmware** | Uses RAM vectors ($7E70-$7E73) for flexibility |

**Golden Rules:**

1. Save all registers you modify in your handler
2. Clear the interrupt source before returning
3. Keep handlers short—do minimal work
4. Use SEI/CLI to protect critical sections
5. Set up handlers completely before enabling interrupts

---

## Hands-On Exercises

### Exercise 1: Identify the Interrupt Type

Given this stack state after an interrupt:

```text
$01FD: $34    ← SP points here
$01FE: $00
$01FF: $82
```

- What was the return address?
- What flags were set in the Processor Status?

**Answer:**

- Return address: $8200 (low=$00, high=$82)
- P register: $34 = 0011 0100
  - Bit 5 (always 1): set
  - Bit 4 (B flag): set ← This was a BRK instruction!
  - Bit 2 (I flag): set (interrupts were disabled)

### Exercise 2: Write an NMI Counter

Write code to install an NMI handler that increments a counter at $0200
each time NMI occurs.

**Answer:**

```asm
install_nmi_counter:
        SEI
        LDA #<nmi_counter
        STA $7E72
        LDA #>nmi_counter
        STA $7E73
        CLI
        RTS

nmi_counter:
        PHA
        INC $0200
        PLA
        RTI
```

### Exercise 3: Critical Section

Write a routine that safely increments a 16-bit counter at $0300-$0301
that might be read by an interrupt handler.

**Answer:**

```asm
safe_increment:
        PHP                             ; Save flags including I
        SEI                             ; Disable interrupts
        INC $0300                       ; Increment low byte
        BNE @done
        INC $0301                       ; Increment high byte if wrapped
@done:
        PLP                             ; Restore flags (and I)
        RTS
```

---

## Next Steps

Now that you understand interrupts, continue your learning:

- [Interrupt Flow](../architecture/interrupt-flow.md) - Detailed firmware interrupt architecture
- [VIA Overview](../hardware/via-overview.md) - VIA timer and interrupt configuration
- [CPU State Save](../walkthroughs/cpu-state-save.md) - How SAVE_CPU_STATE preserves context
- [Zero Page](zero-page.md) - Fast variable access for interrupt handlers

---

*Interrupts are the heartbeat of responsive embedded systems. Master them!*
