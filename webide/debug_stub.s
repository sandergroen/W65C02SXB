; Debug Stub for Single-Step Debugging
; Place at $0300 in RAM
;
; This routine executes one instruction and returns to monitor
;
; Memory layout:
;   $0300-$0302: Copied instruction (max 3 bytes)
;   $0303: JMP $81A9 (back to monitor loop)
;
; Usage:
;   1. Copy target instruction to $0300-$0302
;   2. Write JMP $81A9 at $0303
;   3. Set PC in CPU state to $0300
;   4. Call EXECUTE command
;   5. Monitor will regain control after instruction executes

.org $0300

DEBUG_STUB:
    ; Space for instruction (1-3 bytes)
    .byte $EA, $EA, $EA    ; NOP NOP NOP (placeholder)
    
RETURN_TO_MONITOR:
    JMP $81A9              ; Jump back to monitor main loop

; Total size: 6 bytes
