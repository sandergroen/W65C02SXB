;===============================================================================
; W65C02SXB Firmware - Data Section
;===============================================================================
; Module: data.s
; Purpose: Version strings, data tables, and constant data
;-------------------------------------------------------------------------------
; Location: $8000-$80FF (first 256 bytes of ROM)
;===============================================================================

        .setcpu "65C02"

;===============================================================================
; HEADER_DATA - Firmware identification and version information
;===============================================================================
; Location: $8000-$804F
; Format: Signature bytes followed by version string
;===============================================================================

        .segment "HEADER"

HEADER_DATA:
        .byte   "WDC"                   ; $8000-$8002: Signature
        .byte   $FF                     ; $8003: Padding
        .byte   $4C, $15, $81           ; $8004-$8006: JMP $8115 (emergency reset?)
        .byte   $FF                     ; $8007: Padding
        
        ; Version string (exact copy from original)
        .asciiz "WDC65c02SK WDCMON Version =  2.0.4.3Version Date = Tue Jul  2 2013 16:24"
        
        ; Padding with $FF bytes to reach $8080
        .res    ($80 - (* - HEADER_DATA)), $FF

;===============================================================================
; DATA_TABLE - Function pointers and initialization data
;===============================================================================
; Location: $8080-$809F
; Purpose: Jump table and system initialization vectors
;===============================================================================

        .segment "DATA"
        
DATA_TABLE:
        ; This appears to be a function pointer table
        .word   $8004                   ; $8080: -> Emergency reset vector
        .word   $8121                   ; $8082: -> Function pointer
        .word   $84B9                   ; $8084: -> Function pointer
        .word   $84CB                   ; $8086: -> USB_RECEIVE_BYTE
        .word   $84F0                   ; $8088: -> USB_SEND_BYTE
        .word   $7E11                   ; $808A: -> RAM variable
        .word   $8008                   ; $808C: -> Function pointer
        .word   $7E70                   ; $808E: -> IRQ vector pointer (RAM)
        .word   $8404                   ; $8090: -> IRQ handler
        .word   $841E                   ; $8092: -> NMI handler
        .word   $8404                   ; $8094: -> IRQ handler (duplicate)
        .word   $841E                   ; $8096: -> NMI handler (duplicate)
        
        ; Padding from $8098 to $8100 with $FF bytes
        ; Header started at ROM $8000, we're now at $8098, need to reach $8100
        ; That's 256 - 152 = 104 bytes of padding needed
        .res    104, $FF

;===============================================================================
; End of data.s  
;===============================================================================
