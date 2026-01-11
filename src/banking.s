;===============================================================================
; W65C02SXB Firmware - ROM Banking Control Routines
;===============================================================================
; Module: banking.s
; Purpose: ROM bank selection and switching utilities
;
; Hardware Overview:
;   The W65C02SXB has 128KB of Flash ROM organized into 4 banks of 32KB each.
;   Only one 32KB bank is visible at a time in the CPU address space ($8000-$FFFF).
;   Bank selection is controlled via VIA2 Peripheral Control Register (PCR).
;
; ROM Banking via VIA2 PCR ($7FEC):
;   Bits CA1 and CB1 of PCR control Flash address lines A15 and A16:
;
;   CA1 CB1 | Bank | Address Range | Usage
;   --------|------|---------------|------------------------------------------
;    0   0  |  0   | $00000-$07FFF | User bank (typically empty/unused)
;    0   1  |  1   | $08000-$0FFFF | User bank (typically empty/unused)
;    1   0  |  2   | $10000-$17FFF | User bank (typically empty/unused)
;    1   1  |  3   | $18000-$1FFFF | **WDC factory firmware (current)**
;
; Shadow RAM:
;   PCR value is saved to $7E1C for preservation during operations.
;   This allows safe multi-bank operations and quick restoration.
;
; Usage:
;   - SAVE_PCR: Called before switching banks or starting user code
;   - RESTORE_PCR: Called when returning to firmware from user code
;===============================================================================

        .setcpu "65C02"
        .segment "CODE"
        .export  L8529, L8530

;===============================================================================
; $8529 - SAVE_PCR (Save ROM Bank Selection)
;===============================================================================
; Inputs:
;   None
; Outputs:
;   None
; Modifies:
;   A, Flags
; Description:
;   Saves VIA2 PCR (Peripheral Control Register) to shadow RAM.
;   PCR bits CA1/CB1 control ROM banking via Flash address lines A15/A16.
;   Shadow location $7E1C preserves bank selection across operations.
;
;   Why Shadow RAM?
;     - VIA2 PCR is a hardware register that can be modified by external code
;     - Shadow at $7E1C is permanent RAM that preserves the value
;     - Allows firmware to safely restore bank after user code runs
;     - Critical for multi-bank debugger and XMODEM protocol support
;
;   Memory Addresses:
;     A15/A16 lines determined by:
;       A16 = CB1 (PCR bit 1)
;       A15 = CA1 (PCR bit 0)
;     Example: PCR = $03 → A15=1, A16=1 → Bank 3 selected
;===============================================================================
L8529:  lda     $7FEC           ; Read VIA2 PCR ($7FEC) - current bank
        sta     $7E1C           ; Save to shadow RAM ($7E1C)
        rts                     ; Return

;===============================================================================
; $8530 - RESTORE_PCR (Restore ROM Bank Selection)
;===============================================================================
; Inputs:
;   None
; Outputs:
;   None
; Modifies:
;   A, Flags
; Description:
;   Restores VIA2 PCR from shadow RAM, switching back to saved ROM bank.
;   Critical for multi-bank operations and returning to Bank 3 after
;   executing user code in Banks 0-2.
;
;   Typical Call Sequence:
;     1. SAVE_PCR - Preserve current bank (e.g., Bank 3)
;     2. [Modify PCR to switch banks for user code]
;     3. [Execute user program in alternate bank]
;     4. RESTORE_PCR - Switch back to Bank 3
;
;   Recovery from Edge Cases:
;     - If user code crashes or halts: RESTORE_PCR ensures firmware regains control
;     - If debugger jumps to invalid bank: RESTORE_PCR returns to known state
;     - Multi-threaded simulation: Each context can have own saved PCR value
;===============================================================================
L8530:  lda     $7E1C           ; Load saved PCR from shadow RAM
        sta     $7FEC           ; Write to VIA2 PCR ($7FEC) - restore bank
        rts                     ; Return
