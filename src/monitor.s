;===============================================================================
; W65C02SXB Firmware - Monitor Sync Loop (Bank 3)
;===============================================================================
; Extracted from da65 disassembly of bank3.bin. Byte-for-byte identical to the
; original ROM. This file holds only the monitor sync/dispatch loop and the
; command jump table.
;===============================================================================

        .setcpu "65C02"
        .segment "CODE"
        .import  L84CB, L84F0    ; From usb.s
        .export  L81A9
        .assert * = $81A9, error, "Monitor loop start drifted"

;===============================================================================
; $81A9 - MONITOR SYNC LOOP (Entry Point)
;===============================================================================
; Main loop protocol:
;   1. Wait for $55 sync byte via USB
;   2. Wait for $AA sync byte via USB
;   3. Send $CC acknowledge
;   4. Receive command byte (0-9)
;   5. Dispatch to handler via jump table at $81E1
;   6. Handler executes and returns to step 1
;
; USB Protocol:
;   Host → Device: $55 (sync byte 1)
;   Host → Device: $AA (sync byte 2)
;   Device → Host: $CC (acknowledge)
;   Host → Device: $00-$09 (command number)
;   Device executes command and returns here
;===============================================================================
L81A9:  ; Save zero-page $00-$04 to shadow area
        ldx     #$04            ; Initialize counter for 5 bytes ($00-$04)
L81AB:  lda     $00,x           ; Load byte from zero-page
        sta     $7E14,x         ; Store to shadow area at $7E14-$7E18
        dex                     ; Decrement counter
        bpl     L81AB           ; Loop until X becomes negative (after $00)

        ; Wait for sync pattern $55 $AA
L81B3:  jsr     L84CB           ; Receive byte from USB into A (blocking)
L81B6:  cmp     #$55            ; Is it first sync byte $55?
        bne     L81B3           ; No - keep waiting for $55
        jsr     L84CB           ; Yes - receive next byte
        cmp     #$AA            ; Is it second sync byte $AA?
        bne     L81B6           ; No - go back to waiting for $55
        
        ; Sync pattern received - send acknowledge
        lda     #$CC            ; Load acknowledge byte $CC
        jsr     L84F0           ; Send via USB to host
        
        ; Receive and validate command number
        jsr     L84CB           ; Receive command byte from USB
        sec                     ; Set carry for subtraction
        sbc     #$00            ; Subtract 0 (effectively clears carry)
        cmp     #$0A            ; Compare with 10 (valid commands are 0-9)
        bcs     L81B3           ; If >= 10, invalid command - restart sync loop
        
        ; Valid command (0-9) - dispatch via jump table
        asl     a               ; Multiply command by 2 (table has 16-bit words)
        tax                     ; Transfer to X for indexing
        
        ; Push return address $81B3 onto stack (command returns here)
        lda     #$81            ; High byte of return address
        pha                     ; Push high byte
        lda     #$B2            ; Low byte of return address ($81B3-1 = $81B2)
        pha                     ; Push low byte (RTS adds 1)
        
        ; Push command handler address from jump table
        lda     L81E2,x         ; Load high byte of handler address
        pha                     ; Push high byte
        lda     L81E1,x         ; Load low byte of handler address (minus 1)
        pha                     ; Push low byte (RTS adds 1)
        
        rts                     ; "Return" to command handler address on stack

;===============================================================================
; $81E1-$81F4 - COMMAND JUMP TABLE (little-endian 16-bit words)
;===============================================================================
; This table contains 10 command handler addresses minus 1 (for RTS trick).
; Each entry is a 16-bit little-endian address (low byte, high byte).
; da65 disassembler interprets raw data bytes as instructions, creating
; nonsensical opcodes. These must be preserved EXACTLY to maintain binary match.
;
; Jump Table Structure:
;   Command 0: $81F4-1 = $81F3 → Version info (sends $00)
;   Command 1: $81FA-1 = $81F9 → Write memory with sequence numbers
;   Command 2: $822D-1 = $822C → Write memory with 24-bit address
;   Command 3: $82AF-1 = $82AE → Read memory with 24-bit address
;   Command 4: $8307-1 = $8306 → Get system status (29 bytes)
;   Command 5: $8398-1 = $8397 → Execute user code via state restore
;   Command 6: $83CC-1 = $83CB → Reserved (placeholder)
;   Command 7: $83CF-1 = $83CE → Send status bytes ($24,$80,$00)
;   Command 8: $83DD-1 = $83DC → Test/validate
;   Command 9: $83F0-1 = $83EF → Extended test with parameter
;
; Actual Binary Data (20 bytes from $81E1-$81F4):
;   $81E1-$81E2: F3 81   (Command 0: $81F3) → .byte $F4 generates $F3+1
;   $81E3-$81E4: F9 81   (Command 1: $81F9) → sta ($F9,x)
;   $81E5-$81E6: 2C 82   (Command 2: $822C) → sta ($2C,x)
;   $81E7-$81E8: AE 82   (Command 3: $82AE) → .byte $82, ldx $0682
;   $81E9-$81EA: 06 83   (Command 4: $8306) → .byte $83
;   $81EB-$81EC: 97 83   (Command 5: $8397) → tya, .byte $83
;   $81ED-$81EE: CB 83   (Command 6: $83CB) → wai, .byte $83
;   $81EF-$81F0: CE 83   (Command 7: $83CE) → wai, .byte $83
;   $81F1-$81F2: DC 83   (Command 8: $83DC) → dec $EF83,x
;   $81F3-$81F4: EF 83   (Command 9: $83EF) → .byte $83
;
; WARNING: The instructions below are DATA interpreted as CODE by da65.
; DO NOT modify these opcodes - binary equivalence required!
;===============================================================================
L81E1:  .byte   $F4             ; $F3: Command 0 low-1 (RTS adds 1 → $81F4)
L81E2:  sta     ($F9,x)         ; $81: $F9: Command 0 hi, Command 1 lo-1
        sta     ($2C,x)         ; $81: $2C: Command 1 hi, Command 2 lo-1
        .byte   $82             ; $82: Command 2 high byte
        ldx     $0682           ; $AE $82 $06: Cmd 3 lo-1, Cmd 3 hi, Cmd 4 lo-1
        .byte   $83             ; $83: Command 4 high byte
        tya                     ; $97: Command 5 low byte-1
        .byte   $83             ; $83: Command 5 high byte
L81ED:  wai                     ; $CB: Command 6 low byte-1
        .byte   $83             ; $83: Command 6 high byte
        wai                     ; $CE: Command 7 low byte-1
        .byte   $83             ; $83: Command 7 high byte
        dec     $EF83,x         ; $DC $83 $EF: Cmd 8 lo-1, hi, Cmd 9 lo-1
        .byte   $83             ; $83: Command 9 high byte

;===============================================================================
; $81F5-$81F9 - COMMAND 0 HANDLER (Version/Status)
;===============================================================================
; Command 0 handler - sends single $00 byte via USB and returns.
; Purpose unclear - may be version info, ping response, or unused.
;===============================================================================
        lda     #$00            ; Load status/version byte $00
        jmp     L84F0           ; Send via USB and return (L84F0 → L81A9)
