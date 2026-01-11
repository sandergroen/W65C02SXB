;===============================================================================
; W65C02SXB Firmware - IRQ/BRK Handler (Bank 3)
;===============================================================================
; Extracted from bank3.bin. Byte-for-byte identical to original ROM.
; Handles interrupt processing, CPU state save/restore, and return to monitor.
; NOTE: Commands 5-9 have been moved to src/commands.s for better organization.
;===============================================================================

        .setcpu "65C02"
        .segment "CODE"
        .import  L84CB, L84F0    ; From usb.s
        .import  L8529           ; From banking.s
        .import  L81A9
        .assert * = $8404, error, "IRQ/BRK handler start drifted"

;===============================================================================
; $8404 - IRQ/BRK VECTOR HANDLER (Entry Point)
;===============================================================================
; This is the entry point called from the IRQ vector at $FFFE.
; Determines if interrupt was BRK or hardware IRQ and processes accordingly.
; Saves full CPU state to RAM area $7E00-$7E13 for debugger inspection.
;===============================================================================
        inc     $7E11           ; Increment interrupt nesting level counter
        pha                     ; Save A register to stack
        phx                     ; Save X register to stack
        tsx                     ; Transfer stack pointer to X
        lda     $0103,x         ; Load processor status from stack (3 bytes back)
        plx                     ; Restore X register
        and     #$10            ; Isolate B flag (bit 4) - set if BRK instruction
        bne     L8419           ; If B flag set, this is a BRK - jump to handler
        
        ; Hardware IRQ (not BRK) - redirect to user IRQ handler
        stz     $7E11           ; Clear interrupt nesting level
        pla                     ; Restore A register
        jmp     ($7EFE)         ; Jump through user IRQ vector at $7EFE

L8419:  ; BRK instruction detected - enter debug mode
        lda     #$02            ; Error code $02 = BRK instruction
        jmp     L842D           ; Jump to state save routine

        ; Alternative IRQ entry point (address $841D)
        pha                     ; Save A register
        lda     $7E11           ; Load interrupt nesting level
        bne     L842B           ; If already in interrupt, skip to RTI
        inc     $7E11           ; Set nesting level to 1
        lda     #$07            ; Error code $07 = IRQ while not nested
        bra     L842D           ; Jump to state save routine
        
L842B:  pla                     ; Restore A (nested interrupt)
        rti                     ; Return from nested interrupt

;===============================================================================
; $842D - SAVE CPU STATE TO DEBUG AREA
;===============================================================================
; Saves complete CPU state including all registers, flags, and stack pointer
; to RAM area $7E00-$7E13 for debugger/monitor access.
; After saving state, reports error code and returns to monitor loop.
;===============================================================================
L842D:  sta     $7E13           ; Save error/interrupt type code
        pla                     ; Pull A register value from stack
        sta     $7E00           ; Save A to debug area
        stx     $7E02           ; Save X register to debug area
        sty     $7E04           ; Save Y register to debug area
        pla                     ; Pull processor status from stack
        sta     $7E0C           ; Save P (flags) to debug area
        pla                     ; Pull PC low byte from stack
        sta     $7E06           ; Save PC low to debug area
        pla                     ; Pull PC high byte from stack
        sta     $7E07           ; Save PC high to debug area
        
        ; Clear extended registers/state
        stz     $7E0E           ; Clear extended register 1
        stz     $7E0F           ; Clear extended register 2
        stz     $7E08           ; Clear extended register 3
        stz     $7E09           ; Clear extended register 4
        stz     $7E01           ; Clear A shadow/extension
        stz     $7E03           ; Clear X shadow/extension
        stz     $7E05           ; Clear Y shadow/extension
        
        tsx                     ; Get current stack pointer
        stx     $7E0A           ; Save stack pointer to debug area
        lda     #$01            ; Set flag value $01
        sta     $7E0B           ; Mark stack valid flag
        sta     $7E0D           ; Mark state saved flag (enables Command 5 restore)
        jmp     L846A           ; Jump to error reporting routine

;===============================================================================
; $846A - REPORT ERROR AND RETURN TO MONITOR
;===============================================================================
; Saves VIA2 configuration, sends error code via USB, returns to monitor loop.
;===============================================================================
L846A:  jsr     L8529           ; Save VIA2 PCR register to shadow ($7E1C)
        lda     $7E13           ; Load error/interrupt type code
        jsr     L84F0           ; Send error code byte via USB
        jmp     L81A9           ; Jump back to monitor sync loop