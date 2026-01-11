;===============================================================================
; W65C02SXB Firmware - USB/FT245RL Communication Routines
;===============================================================================
; Module: usb.s
; Purpose: FT245RL USB FIFO initialization and byte-level I/O
;
; USB Protocol (FT245RL FIFO):
;   - Sync: handled in monitor.s (host sends $55,$AA; device replies $CC)
;   - I/O: Port A = data, Port B bits: 0=TXE#, 1=RXF#, 2=WR, 3=RD#
;   - Reads: poll RXF# low, strobe RD# to latch data
;   - Writes: poll TXE# low, strobe WR to send data
;   - Timeouts: none in ROM; host must pace traffic
;
; Hardware Connections:
;   VIA2 Port A ($7FE1): 8-bit bidirectional data bus to FT245RL
;   VIA2 Port B ($7FE0): Control signals
;     - Bit 0: TXE# (input, low = ready to send)
;     - Bit 1: RXF# (input, low = data available)
;     - Bit 2: WR (output, pulse to write data)
;     - Bit 3: RD# (output, pulse to read data)
;===============================================================================

        .setcpu "65C02"
        .segment "CODE"
        .import  L81A9
        .export  L8476, L84CB, L84F0, L851E
        ; .assert * = $8476, error, "USB routines start drifted"

;===============================================================================
; $8476 - HW_INIT_IO (VIA2 + FT245RL Initialization)
;===============================================================================
; Inputs:
;   None
; Outputs:
;   None
; Modifies:
;   A, X, Flags, VIA2 registers
; Description:
;   Initializes VIA2 (W65C22) for USB FIFO communication via FT245RL.
;   Configures port directions, control registers, and performs reset sequence.
;   Sets Port A as bidirectional data bus, Port B as control signals.
;   Waits for FT245RL to initialize and become ready.
;===============================================================================
L8476:  ; Initialize VIA2 Auxiliary Control Register (ACR)
        lda     #$00            ; ACR = $00: disable latching, T1/T2 one-shot mode
        sta     $7FEB           ; Write to VIA2 ACR ($7FEB)
        
        ; Initialize VIA2 Peripheral Control Register (PCR)
        lda     #$00            ; PCR = $00: CA1/CA2/CB1/CB2 = input/low
        sta     $7FEC           ; Write to VIA2 PCR ($7FEC) - controls ROM banking
        sta     $7E1C           ; Save PCR to shadow area ($7E1C)
        
        ; Configure Port B as outputs for control signals
        lda     #$18            ; DDRB = $18 = %00011000 (bits 3,4 output)
        sta     $7FE0           ; VIA2 Port B ($7FE0): WR/RD# control lines
        
        ; Configure Port A data direction
        lda     #$1C            ; DDRA = $1C = %00011100
        sta     $7FE2           ; VIA2 Port A DDR ($7FE2)
        sta     $7E1D           ; Save DDRA to shadow ($7E1D)
        
        ; Initialize Port A to input mode
        lda     #$00            ; Set Port A direction to input
        sta     $7FE3           ; VIA2 DDRA ($7FE3) - 8-bit data bus
        sta     $7E1E           ; Save to shadow ($7E1E)
        
        ; FT245RL reset sequence
        lda     $7FE0           ; Read current Port B value
        pha                     ; Save original value
        and     #$EF            ; Clear bit 4 (assert reset?)
        sta     $7FE0           ; Write to Port B
        
        ; Wait for FT245RL to initialize
        ldx     #$5D            ; Load delay counter (93 loops)
        jsr     L851E           ; Call delay routine (~23ms @ 4MHz)
        
        ; Release reset
        pla                     ; Restore original Port B value
        sta     $7FE0           ; Write back to Port B
        
        ; Wait for USB ready (RXF# = bit 5 low)
        lda     #$20            ; Bit 5 mask (RXF# inverted?)
L84AC:  bit     $7FE0           ; Test Port B bit 5
        bne     L84AC           ; Loop until bit 5 = 0 (ready)
        
        ; Check bit 6 status
        lda     $7FE0           ; Read Port B
        and     #$40            ; Isolate bit 6
        beq     L851D           ; If clear, jump to RTS at $851D
        rts                     ; Return if bit 6 set

        ; Unused/unreachable code (dead code after RTS at $84B5)
        lda     #$00            ; Set Port A to input
        sta     $7FE3           ; Write to VIA2 DDRA
        lda     #$02            ; Mask for bit 1 (RXF#)
        bit     $7FE0           ; Test Port B
        bne     L84C8           ; If RXF# high (no data), return 0
        lda     #$01            ; Else return 1 (data available)
        rts

L84C8:  lda     #$00            ; Return 0 (no data)
        rts

;===============================================================================
; $84CB - USB_RECEIVE_BYTE (FT245RL Read)
;===============================================================================
; Inputs:
;   None
; Outputs:
;   A = Byte received from USB host
; Modifies:
;   A, X, Flags
; Description:
;   Receives one byte from host via FT245RL USB FIFO.
;   Waits for RXF# low (data available), then strobes RD# to latch data.
;   Port B control: bit 1=RXF# (input), bit 3=RD# (output)
;   Timing: NOPs ensure FT245RL tRD setup time (50ns minimum).
;
;   Protocol:
;     1. Poll RXF# (bit 1 of Port B) until low (data available)
;     2. Set RD# high (prepare to read)
;     3. Set RD# low (active strobe)
;     4. Wait for FT245 data bus setup (NOPs)
;     5. Read data from Port A
;     6. Release RD# (set high again)
;===============================================================================
L84CB:  ; Configure Port A as input for reading data
        lda     #$00            ; DDRA = $00: all bits input
        sta     $7FE3           ; Write to VIA2 Port A DDR ($7FE3)
        
        ; Wait for data available (RXF# = bit 1 low)
        lda     #$02            ; Bit 1 mask (RXF# status)
L84D2:  bit     $7FE0           ; Test VIA2 Port B bit 1
        bne     L84D2           ; Loop while RXF# = 1 (no data)
        
        ; Data available - prepare RD# strobe
        lda     $7FE0           ; Read current Port B value
        ora     #$08            ; Set bit 3 (RD# = high/inactive)
        tax                     ; Save high state in X
        and     #$F7            ; Clear bit 3 (RD# = low/active)
        sta     $7FE0           ; Assert RD# to enable FT245 output
        
        ; Wait for data setup time (tRD = 50ns min)
        nop                     ; 2 cycles @ 4MHz = 500ns
        nop                     ; Total 8 cycles = 2µs (safe margin)
        nop
        nop
        
        ; Read data byte from FT245RL
        lda     $7FE1           ; Read VIA2 Port A (data bus)
        stx     $7FE0           ; Deassert RD# (restore high state)
        rts                     ; Return with data in A

        ; Unreachable error return (dead code)
        lda     #$EE            ; Error code $EE
        rts

;===============================================================================
; $84F0 - USB_SEND_BYTE (FT245RL Write)
;===============================================================================
; Inputs:
;   A = Byte to send to USB host
; Outputs:
;   A = Byte read back from Port A (verification)
; Modifies:
;   A, X, Flags
; Description:
;   Sends one byte to host via FT245RL USB FIFO.
;   Waits for TXE# low (space available), writes data, strobes WR.
;   Port B control: bit 0=TXE# (input), bit 2=WR (output)
;   Timing: NOPs ensure FT245RL tWR setup time (50ns minimum).
;
;   Protocol:
;     1. Set Port A data direction to output
;     2. Store byte to Port A latch
;     3. Poll TXE# (bit 0 of Port B) until low (buffer ready)
;     4. Set WR high (prepare to write)
;     5. Set Port A DDR to output
;     6. Wait for data setup (NOPs)
;     7. Set WR low (active strobe) to latch into FT245
;     8. Read back verification
;     9. Return Port A to input mode
;===============================================================================
L84F0:  ; Configure Port A as input initially
        ldx     #$00            ; DDRA = $00: all bits input
        stx     $7FE3           ; Write to VIA2 Port A DDR ($7FE3)
        sta     $7FE1           ; Write data byte to Port A latch
        
        ; Wait for transmit buffer ready (TXE# = bit 0 low)
        lda     #$01            ; Bit 0 mask (TXE# status)
L84FA:  bit     $7FE0           ; Test VIA2 Port B bit 0
        bne     L84FA           ; Loop while TXE# = 1 (buffer full)
        
        ; Buffer ready - prepare WR strobe
        lda     $7FE0           ; Read current Port B value
        and     #$FB            ; Clear bit 2 (WR = low/inactive)
        tax                     ; Save low state in X
        ora     #$04            ; Set bit 2 (WR = high/active)
        sta     $7FE0           ; WR high (setup phase)
        
        ; Configure Port A as output for write
        lda     #$FF            ; DDRA = $FF: all bits output
        sta     $7FE3           ; Write to VIA2 Port A DDR ($7FE3)
        
        ; Wait for data setup time (tWR = 50ns min)
        nop                     ; 2 cycles @ 4MHz = 500ns
        nop                     ; Total 4 cycles = 1µs (safe margin)
        
        ; Assert WR to latch data into FT245RL
        stx     $7FE0           ; WR low (write strobe)
        
        ; Read back verification and cleanup
        lda     $7FE1           ; Read Port A (verify data latched)
        ldx     #$00            ; DDRA = $00: return to input
        stx     $7FE3           ; Write to Port A DDR
        rts                     ; Return with verified data in A

L851D:  rts

;===============================================================================
; $851E - DELAY_SPIN (Timing Loop)
;===============================================================================
; Inputs:
;   X = Outer loop counter (number of 256-cycle iterations)
; Outputs:
;   None
; Modifies:
;   X, Flags (A preserved)
; Description:
;   Nested delay loop for timing-critical operations.
;   Inner loop: 256 iterations × 5 cycles = 1280 cycles per outer loop
;   Total cycles ≈ X × 1280 cycles
;   At 4MHz: each outer loop ≈ 320µs, X=$5D (93) ≈ 29.8ms
;
;   Cycle Count per Iteration:
;     - phx: 3 cycles (save X)
;     - ldx #$00: 2 cycles (init inner counter)
;     - L8521 loop: 256 × (dex:2 + bne:3) = 1280 cycles
;     - plx: 4 cycles (restore X)
;     - dex: 2 cycles (outer loop counter)
;     - bne: 3 cycles (branch if outer not done)
;     Total per iteration: ~1296 cycles
;
;   Example: X = $5D (93)
;     Delay = 93 × 1296 cycles ÷ 4,000,000 = ~30ms
;===============================================================================
L851E:  phx                     ; Save X (outer counter) to stack
        ldx     #$00            ; Initialize inner counter to 256 (0→256)
L8521:  dex                     ; Decrement inner counter (2 cycles)
        bne     L8521           ; Loop until X=0 (3 cycles if branch taken)
                                ; Inner loop: 256×5 = 1280 cycles
        plx                     ; Restore X (outer counter)
        dex                     ; Decrement outer counter
        bne     L851E           ; Repeat outer loop if X ≠ 0
        rts                     ; Return when outer counter reaches 0
