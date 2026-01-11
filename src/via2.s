;===============================================================================
; W65C02SXB Firmware - VIA2 Hardware Module (Refactored)
;===============================================================================
; Module: via2.s
; Status: REFACTORED (code moved to usb.s and banking.s)
;
; This module originally contained:
;   - USB FIFO routines (HW_INIT_IO, USB_RECEIVE_BYTE, USB_SEND_BYTE, DELAY_SPIN)
;   - ROM Banking helpers (SAVE_PCR, RESTORE_PCR)
;
; Now split into:
;   - usb.s: FT245RL USB FIFO communication
;   - banking.s: ROM bank selection and switching
;
; This file retains only the $8537 placeholder for binary address alignment.
;===============================================================================

        .setcpu "65C02"
        .segment "CODE"
        .import  L81A9
        .export  L8537

;===============================================================================
; PLACEHOLDER SECTION ($8537)
;===============================================================================
; $8537 - PLACEHOLDER (Unused Export)
;
; Exported symbol for future expansion or alignment padding.
; This location maintains binary compatibility.
;===============================================================================
L8537:  rts                     ; Immediate return (no operation)

        rts                     ; Dead code padding (unreachable)

        rts                     ; Dead code padding (unreachable)

        rts                     ; Dead code padding (unreachable)

        rts                     ; Dead code padding (unreachable)

        .byte   $FF
        .byte   $FF
