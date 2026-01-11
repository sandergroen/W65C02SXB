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
; HEADER_DATA - Firmware Identification and Version Information
;===============================================================================
; Location: $8000-$807F (128 bytes)
; Purpose: ROM identification, version string, and emergency reset vector
; Format:
;   $8000-$8002: "WDC" signature (ASCII)
;   $8003:       Padding byte ($FF)
;   $8004-$8006: JMP $8115 (emergency/alternate reset vector)
;   $8007:       Padding byte ($FF)
;   $8008-$805B: Version string (null-terminated ASCII)
;   $805C-$807F: Padding with $FF (erased Flash)
;
; Version String Contents:
;   Board:    WDC65c02SK (W65C02SXB development board)
;   Monitor:  WDCMON Version 2.0.4.3
;   Date:     Tue Jul 2 2013 16:24 (build timestamp)
;===============================================================================

        .segment "HEADER"

HEADER_DATA:
        .byte   "WDC"                   ; $8000-$8002: WDC signature (identifier)
        .byte   $FF                     ; $8003: Erased Flash padding
        .byte   $4C, $15, $81           ; $8004-$8006: JMP $8115 (alternate reset)
                                        ; Emergency entry if vectors corrupted
        .byte   $FF                     ; $8007: Erased Flash padding
        
        ; $8008-$805B: Version identification string
        ; Human-readable firmware version and build date
        ; Null-terminated for string functions
        .asciiz "WDC65c02SK WDCMON Version =  2.0.4.3Version Date = Tue Jul  2 2013 16:24"
        
        ; $805C-$807F: Padding to next section boundary
        ; Fills remainder of 128-byte header block with erased Flash pattern
        .res    ($80 - (* - HEADER_DATA)), $FF

;===============================================================================
; DATA_TABLE - System Function Pointer Table
;===============================================================================
; Location: $8080-$8097 (24 bytes)
; Purpose: Reference table for key system addresses and RAM locations
; Format: Little-endian 16-bit addresses (12 entries)
;
; Table Usage:
;   - May be used by external debugger/programmer tools (TIDE IDE)
;   - Provides symbolic access to firmware entry points
;   - Maps important RAM shadow locations for state inspection
;   - Allows host software to discover handler addresses dynamically
;===============================================================================

        .segment "DATA"
        
DATA_TABLE:
        ; $8080: Emergency/alternate reset vector
        .word   $8004                   ; → JMP $8115 in header (backup reset)
        
        ; $8082: Alternate SAVE_CPU_STATE entry point
        .word   $8121                   ; → Alternate entry at $8121 (BRK/IRQ save)
        
        ; $8084: Unknown/unused entry
        .word   $84B9                   ; → Dead code area in via2.s?
        
        ; $8086-$8088: USB FIFO communication routines
        .word   $84CB                   ; → USB_RECEIVE_BYTE (via2.s)
        .word   $84F0                   ; → USB_SEND_BYTE (via2.s)
        
        ; $808A: Interrupt nesting counter (RAM variable)
        .word   $7E11                   ; → Nesting level at $7E11
        
        ; $808C: Version string address
        .word   $8008                   ; → Start of version string at $8008
        
        ; $808E: IRQ vector pointer (RAM indirect jump target)
        .word   $7E70                   ; → IRQ vector storage at $7E70-$7E71
        
        ; $8090-$8092: Default interrupt handlers
        .word   $8404                   ; → IRQ/BRK handler in interrupts.s
        .word   $841E                   ; → NMI handler (alternate IRQ entry?)
        
        ; $8094-$8096: Duplicate handler addresses (redundancy)
        .word   $8404                   ; → IRQ/BRK handler (duplicate)
        .word   $841E                   ; → NMI handler (duplicate)
        
        ; $8098-$80FF: Padding to code segment start
        ; Fills gap from end of table to $8100 (IRQ_HANDLER entry)
        ; 256 - 152 bytes used = 104 bytes of erased Flash ($FF)
        .res    104, $FF

;===============================================================================
; End of data.s  
;===============================================================================
