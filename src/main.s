;===============================================================================
; W65C02SXB Firmware - Main Entry Point and Vectors
;===============================================================================
; Module: main.s
; Purpose: Reset handler, interrupt vectors, CPU state management
;-------------------------------------------------------------------------------
; Author: WDC (Western Design Center)
; Reverse Engineered from: sxb.bin Bank 3 ($18000-$1FFFF)
;
; Memory Map:
;   RAM:  $0000-$7FFF (32KB SRAM)
;   I/O:  $7F80-$7FBF (VIA1, VIA2, PIA1, ACIA1)
;   ROM:  $8000-$FFFF (32KB window into 128KB Flash, Bank 3 active)
;===============================================================================

        .setcpu "65C02"

; Note: All code is now self-contained in this module
; External functions are included via .incbin at the end

;===============================================================================
; RAM Variables
;===============================================================================
        .include "inc/w65c02sxb.inc"

;===============================================================================
; Interrupt Vector Table
;===============================================================================
; These vectors are located at the top of ROM ($FFFA-$FFFF)
; Analysis of sxb.bin shows:
;   NMI:   $8104
;   RESET: $8115  
;   IRQ:   $8100
;===============================================================================

        .segment "VECTORS"
        
        .word   NMI_HANDLER             ; $FFFA-$FFFB: NMI vector
        .word   RESET_HANDLER           ; $FFFC-$FFFD: RESET vector
        .word   IRQ_HANDLER             ; $FFFE-$FFFF: IRQ/BRK vector

;===============================================================================
; CODE Segment - Starts at $8100
;===============================================================================

        .segment "CODE"

;===============================================================================
; IRQ_HANDLER - Interrupt Request / Break Handler
;===============================================================================
; Location: $8100
; Inputs:
;   None (called by CPU on IRQ/BRK)
; Outputs:
;   None (jumps to handler)
; Modifies:
;   None (indirect jump)
; Description:
;   Entry point for hardware interrupts and BRK instructions.
;   Uses indirect jump through RAM vector at $7E70-$7E71.
;   Default vector points to $8404 (IRQ/BRK handler in interrupts.s).
;   Allows dynamic interrupt handler replacement by modifying RAM vector.
;===============================================================================
IRQ_HANDLER:
        jmp     ($7E70)                 ; Indirect jump via RAM vector $7E70-$7E71
                                        ; Default: $8404 (IRQ/BRK detection routine)
        nop                             ; Padding to next handler at $8104

;===============================================================================
; NMI_HANDLER - Non-Maskable Interrupt Handler  
;===============================================================================
; Location: $8104
; Inputs:
;   None (called by CPU on NMI)
; Outputs:
;   None (jumps to handler)
; Modifies:
;   None (indirect jump)
; Description:
;   Entry point for non-maskable interrupts (hardware NMI pin).
;   Uses indirect jump through RAM vector at $7E72-$7E73.
;   Default vector points to $841E (NMI handler).
;   NMI cannot be masked and has higher priority than IRQ.
;===============================================================================
NMI_HANDLER:
        jmp     ($7E72)                 ; Indirect jump via RAM vector $7E72-$7E73
                                        ; Default: $841E (NMI handler routine)
        nop                             ; Padding to next code at $8108

;===============================================================================
; DUPLICATE INTERRUPT VECTORS (Alternate Entry Points)
;===============================================================================
; Location: $8108-$810F
; Purpose: Redundant interrupt handlers for ROM banking compatibility
; Description:
;   When executing from different ROM banks, these duplicate handlers
;   ensure interrupt vectors remain accessible. Provides same indirect
;   jump mechanism as primary handlers at $8100 and $8104.
;===============================================================================
        jmp     ($7E70)                 ; $8108: IRQ duplicate via $7E70-$7E71
        nop                             ; $810B: Padding
        jmp     ($7E72)                 ; $810C: NMI duplicate via $7E72-$7E73
        nop                             ; $810F: Padding

;===============================================================================
; ERROR_LOOP - Fatal Error Handler
;===============================================================================
; Location: $8110
; Inputs:
;   None
; Outputs:
;   Never returns (infinite loop)
; Modifies:
;   A, X, Flags
; Description:
;   Infinite loop for unrecoverable errors.
;   Calls $8538 (placeholder RTS) repeatedly - likely intended for
;   hardware watchdog reset or error LED blinking (unimplemented).
;===============================================================================
ERROR_LOOP:
        jsr     $8538                   ; Call placeholder routine
        bra     ERROR_LOOP              ; Loop forever (BRA is always taken)

;===============================================================================
; RESET_HANDLER - System Reset Handler (Power-On Entry Point)
;===============================================================================
; Location: $8115 (RESET vector points here from $FFFC)
; Inputs:
;   None (CPU state undefined after reset)
; Outputs:
;   Never returns (jumps to monitor loop)
; Modifies:
;   All registers, all RAM
; Description:
;   Primary entry point after hardware reset, power-on, or reset button.
;   Execution flow:
;     1. Save initial CPU state to $7E00-$7E12
;     2. Detect CPU type (NMOS 6502 vs CMOS 65C02)
;     3. Initialize interrupt vectors in RAM
;     4. Initialize VIA2 and USB FIFO hardware
;     5. Jump to monitor sync loop at $81A9
;===============================================================================
.export RESET_HANDLER
RESET_HANDLER:
        jsr     SAVE_CPU_STATE          ; Save registers, detect CPU, init vectors
        jmp     $81A9                   ; Jump to monitor loop (monitor.s)

;===============================================================================
; SAVE_CPU_STATE - Save CPU State and Detect CPU Type
;===============================================================================
; Location: $811B (primary), $8121 (alternate entry)
; Inputs:
;   CPU state (registers on entry)
; Outputs:
;   $7E00-$7E12: Saved CPU state
;   $7E10: CPU type (0=NMOS 6502, 1=CMOS 65C02)
;   $7E70-$7E73: Initialized interrupt vectors
; Modifies:
;   All registers, flags, $7E00-$7E73 RAM area
; Description:
;   Multi-purpose initialization routine:
;   1. Saves all CPU registers to debug area ($7E00-$7E12)
;   2. Detects CPU type using WAI instruction test ($FB opcode)
;   3. Initializes RAM-based indirect interrupt vectors
;   4. Calls hardware initialization ($8476 - VIA2/USB setup)
;
; CPU Detection Method:
;   - Uses $FB opcode: WAI on 65C02, illegal/NOP on NMOS 6502
;   - NMOS: $FB = NOP, carry flag unchanged
;   - 65C02: $FB = WAI (wait for interrupt), carry preserved
;   - Result: $7E10 = 0 (NMOS) or 1 (65C02)
;===============================================================================
SAVE_CPU_STATE:
        ; Primary entry point (from RESET)
        php                             ; Save processor status to stack
        pha                             ; Save accumulator to stack
        lda     #$01                    ; Set flag: entering from RESET
        bra     @continue               ; Skip to common code
        
        ; Alternate entry point at $8121 (for BRK/IRQ - unused?)
        php                             ; Save processor status
        pha                             ; Save accumulator
        ; Falls through with A=$00 (different from reset entry)
        
@continue:
        sei                             ; Disable interrupts during initialization
        cld                             ; Clear decimal mode (binary arithmetic)
        
        ; Clear extended status flags
        stz     $7E1A                   ; Clear extended flag 1
        stz     $7E19                   ; Clear extended flag 2
        
        ; Save X and Y registers
        stx     $7E02                   ; Save X register to $7E02
        sty     $7E04                   ; Save Y register to $7E04
        
        ; Retrieve original A from stack (pushed at entry)
        plx                             ; Pull A into X (use X as temp)
        stx     $7E00                   ; Save original A to $7E00
        
        ; Retrieve original P (processor status) from stack
        ply                             ; Pull P into Y (use Y as temp)
        sty     $7E0C                   ; Save original P to $7E0C
        
        ; Calculate and save original stack pointer
        pha                             ; Push A (preserve current value)
        tsx                             ; Transfer current SP to X
        inx                             ; Adjust for 1 push (just done)
        inx                             ; Adjust for original php
        inx                             ; Adjust for original pha
        stx     $7E0A                   ; Save reconstructed SP to $7E0A
        
        ; Initialize CPU state save area flags
        lda     #$01                    ; Flag value for "valid state"
        sta     $7E0B                   ; Mark stack pointer as valid
        
        ; Clear extended register shadow areas
        lda     #$00                    ; Zero for clearing
        sta     $7E01                   ; Clear A register extension/shadow
        sta     $7E03                   ; Clear X register extension/shadow
        sta     $7E05                   ; Clear Y register extension/shadow
        sta     $7E08                   ; Clear extended register 1
        sta     $7E09                   ; Clear extended register 2
        sta     $7E0E                   ; Clear extended register 3
        sta     $7E0F                   ; Clear extended register 4
        
        ; Mark CPU state as saved (enables Command 5 restore)
        lda     #$01                    ; Flag value for "state saved"
        sta     $7E0D                   ; Set state valid flag at $7E0D
        
        ; CPU Type Detection using WAI instruction behavior
        ; WAI ($FB) on 65C02: Waits for interrupt (preserves flags)
        ; WAI ($FB) on NMOS:  Illegal opcode, acts as multi-byte NOP
        sec                             ; Set carry flag (test condition)
        .byte   $FB                     ; WAI: 65C02 preserves carry, NMOS corrupts
        clc                             ; Clear carry (should not execute on 65C02)
        .byte   $FB                     ; Second WAI test
        
        ; Evaluate carry flag to determine CPU type
        ldx     #$00                    ; Assume NMOS 6502 (X=0)
        bcc     @detected               ; If carry clear, it's NMOS
        inx                             ; Carry still set → 65C02 (X=1)
        
@detected:
        .byte   $FB                     ; Final WAI (ensure stable state)
        stx     $7E10                   ; Store CPU type: 0=NMOS, 1=65C02
        
        pla                             ; Restore A (entry flag from $811D or $8122)
        beq     @skip_vector_init       ; If A=0 (alt entry), skip vector setup
        
        ; Initialize RAM-based vector table at $7EF8-$7EFF
        ; Creates pattern: $8110, $8110, $8110, $8110 (4 vectors)
        ; These may be used for extended interrupt dispatch or debugging
        lda     #$10                    ; Low byte pattern ($10)
        ldx     #$06                    ; Counter: 6, 4, 2, 0 (4 iterations)
@loop_low:
        sta     $7EF8,x                 ; Write $10 to even offsets:
                                        ; $7EFE, $7EFC, $7EFA, $7EF8
        dex                             ; Decrement by 2 each iteration
        dex                             ; Skip odd addresses (high bytes)
        bne     @loop_low               ; Loop until X=0
        
        ; Initialize high bytes of vector table
        lda     #$81                    ; High byte pattern ($81)
        ldx     #$06                    ; Counter: 6, 4, 2, 0
@loop_high:
        sta     $7EF9,x                 ; Write $81 to odd offsets:
                                        ; $7EFF, $7EFD, $7EFB, $7EF9
        dex                             ; Decrement by 2
        dex                             ; Skip even addresses (low bytes)
        bne     @loop_high              ; Loop until X=0
        
@skip_vector_init:
        ; Initialize interrupt nesting counter and status
        lda     #$01                    ; Initial value
        sta     $7E11                   ; Set interrupt nesting level to 1
        dec     a                       ; A = $00 (decrement to zero)
        sta     $7E12                   ; Clear interrupt counter/status
        
        ; Set up primary IRQ indirect jump vector at $7E70-$7E71
        ; Used by IRQ_HANDLER at $8100: jmp ($7E70)
        lda     #$04                    ; Low byte of IRQ handler address
        sta     $7E70                   ; $7E70 = $04
        lda     #$84                    ; High byte of IRQ handler address
        sta     $7E71                   ; $7E71 = $84 → vector = $8404
        
        ; Set up primary NMI indirect jump vector at $7E72-$7E73
        ; Used by NMI_HANDLER at $8104: jmp ($7E72)
        lda     #$1E                    ; Low byte of NMI handler address
        sta     $7E72                   ; $7E72 = $1E
        lda     #$84                    ; High byte of NMI handler address
        sta     $7E73                   ; $7E73 = $84 → vector = $841E
        
        ; Initialize hardware (VIA2, USB FIFO, delays)
        jsr     $8476                   ; Call HW_INIT_IO in via2.s
        rts                             ; Return to RESET_HANDLER → jump to $81A9

;===============================================================================
; REMAINING CODE
;===============================================================================
; The remainder of Bank 3 ($81A9-$853B) is now expressed as assembled
; instructions in src/code_remainder.s. The rest of the ROM window up to the
; vector table is erased flash ($FF) supplied by the linker fill value.
;-------------------------------------------------------------------------------
