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
; Purpose: Handle IRQ and BRK interrupts via indirect vectors
;===============================================================================
IRQ_HANDLER:
        jmp     ($7E70)                 ; $8100: IRQ via indirect vector
        nop                             ; $8103: Padding

;===============================================================================
; NMI_HANDLER - Non-Maskable Interrupt Handler  
;===============================================================================
; Location: $8104
;===============================================================================
NMI_HANDLER:
        jmp     ($7E72)                 ; $8104: NMI via indirect vector
        nop                             ; $8107: Padding

;===============================================================================
; Secondary interrupt entry points (duplicates for compatibility)
;===============================================================================
        jmp     ($7E70)                 ; $8108: IRQ duplicate
        nop                             ; $810B: Padding
        jmp     ($7E72)                 ; $810C: NMI duplicate
        nop                             ; $810F: Padding

;===============================================================================
; ERROR_LOOP - Infinite error loop
;===============================================================================
; Location: $8110
; Purpose: Error handler that calls $8538 in a loop
;===============================================================================
ERROR_LOOP:
        jsr     $8538                   ; $8110: JSR $8538
        bra     ERROR_LOOP              ; $8113: BRA back to $8110

;===============================================================================
; RESET_HANDLER - System Reset Handler
;===============================================================================
; Location: $8115
; Purpose: Main entry point after power-on or hardware reset
; Flow: RESET -> SAVE_CPU_STATE -> Main initialization at $81A9 (in .incbin)
;===============================================================================
.export RESET_HANDLER
RESET_HANDLER:
        jsr     SAVE_CPU_STATE          ; $8115: JSR $811B
        jmp     $81A9                   ; $8118: JMP to main init (included code)

;===============================================================================
; SAVE_CPU_STATE - Save CPU State and Detect Features
;===============================================================================
; Location: $811B
; Purpose:
;   1. Save CPU registers to RAM ($7E00-$7E12)
;   2. Detect CPU type (NMOS 6502 vs CMOS 65C02) using WAI instruction
;   3. Initialize interrupt vector pointers
;   4. Set up hardware
;
; CPU Detection:
;   Uses $FB opcode (WAI on 65C02, illegal on NMOS)
;   Result stored in $7E10: 0=NMOS, 1=65C02
;===============================================================================
SAVE_CPU_STATE:
        php                             ; $811B: Push P
        pha                             ; $811C: Push A
        lda     #$01                    ; $811D: Signal reset entry
        bra     @continue               ; $811F: Branch to common code
        
        ; Alternate entry point (for BRK/IRQ context save)
        php                             ; $8121: Push P
        pha                             ; $8122: Push A
        
@continue:
        sei                             ; $8123: Disable interrupts
        cld                             ; $8124: Clear decimal mode
        
        stz     $7E1A                   ; $8125: Clear flag byte
        stz     $7E19                   ; $8128: Clear flag byte
        
        stx     $7E02                   ; $812B: Save X to temp
        sty     $7E04                   ; $812E: Save Y
        
        plx                             ; $8131: Pop original A into X
        stx     $7E00                   ; $8132: Save A to $7E00
        
        ply                             ; $8135: Pop original P into Y
        sty     $7E0C                   ; $8136: Save P to $7E0C
        
        pha                             ; $8139: Push A
        tsx                             ; $813A: Transfer SP to X
        inx                             ; $813B: Adjust
        inx                             ; $813C: Adjust
        inx                             ; $813D: Adjust for 3 pushes
        stx     $7E0A                   ; $813E: Save SP
        
        ; Initialize status bytes
        lda     #$01
        sta     $7E0B                   ; $8143: Init flag
        
        lda     #$00
        sta     $7E01                   ; $8148: Clear status bytes
        sta     $7E03                   ; $814B
        sta     $7E05                   ; $814E
        sta     $7E08                   ; $8151
        sta     $7E09                   ; $8154
        sta     $7E0E                   ; $8157
        sta     $7E0F                   ; $815A
        
        lda     #$01
        sta     $7E0D                   ; $815F: Set flag
        
        ; CPU Feature Detection using WAI instruction ($FB)
        sec                             ; $8162: Set carry
        .byte   $FB                     ; $8163: WAI (65C02) / illegal (NMOS)
        clc                             ; $8164: Clear carry
        .byte   $FB                     ; $8165: WAI again
        
        ldx     #$00                    ; $8166: Assume NMOS
        bcc     @detected               ; $8168: Branch if carry clear
        inx                             ; $816A: X=1 for 65C02
        
@detected:
        .byte   $FB                     ; $816B: One more WAI
        stx     $7E10                   ; $816C: Store CPU type flag
        
        pla                             ; $816F: Restore A
        beq     @skip_vector_init       ; $8170: Skip if A=0
        
        ; Initialize RAM-based interrupt vectors ($7EF8-$7EFF)
        ; These are used for indirect JMP instructions
        lda     #$10                    ; $8172: Pattern for low bytes
        ldx     #$06                    ; $8174: Counter
@loop_low:
        sta     $7EF8,x                 ; $8176: Write to even addresses
        dex                             ; $8179
        dex                             ; $817A: Skip odd addresses
        bne     @loop_low               ; $817B
        
        lda     #$81                    ; $817D: Pattern for high bytes
        ldx     #$06                    ; $817F
@loop_high:
        sta     $7EF9,x                 ; $8181: Write to odd addresses
        dex                             ; $8184
        dex                             ; $8185
        bne     @loop_high              ; $8186
        
@skip_vector_init:
        ; Initialize more flags
        lda     #$01
        sta     $7E11                   ; $818A: Set status flag
        dec     a                       ; $818D: A = $00
        sta     $7E12                   ; $818E: Clear counter
        
        ; Set up IRQ/NMI indirect jump vectors
        lda     #$04
        sta     $7E70                   ; $8193: IRQ low = $04
        lda     #$84
        sta     $7E71                   ; $8198: IRQ high = $84 -> $8404
        
        lda     #$1E
        sta     $7E72                   ; $819D: NMI low = $1E
        lda     #$84
        sta     $7E73                   ; $81A2: NMI high = $84 -> $841E
        
        jsr     $8476                   ; $81A5: Initialize hardware
        rts                             ; $81A8: Return

;===============================================================================
; REMAINING CODE - Binary Inclusion with Disassembly Reference
;===============================================================================
; The documented code above ($8100-$81A8) shows the key interrupt handlers
; and initialization routines. The remaining firmware code ($81A9-$FFF9)
; contains:
;   - Monitor command handlers (10 commands)
;   - USB communication routines (FT245RL protocol)
;   - Flash ROM programming routines (SST39SF commands)
;   - XMODEM protocol implementation
;   - Utility functions (delays, conversions, string operations)
;   - Hardware initialization routines
;
; IMPLEMENTATION NOTE:
;   We use .incbin for 100% accuracy (da65 disassembly cannot perfectly
;   reconstruct the original binary due to data/code ambiguity).
;   
;   For reference/documentation, see:
;     - bank3_disasm.s (full disassembly, 21,689 lines)
;     - src/code_remainder.s (extracted section from $81A9 onwards)
;   
;   Future work: Document individual routines by analyzing the disassembly
;   and replacing .incbin sections incrementally with documented assembly.
;-------------------------------------------------------------------------------

        ; Include remaining code as .byte directives ($81A9-$FFF9)
        ; This ensures 100% functional firmware - bytes extracted from binary
        .include "code_bytes.s"                 ; 32,337 bytes
