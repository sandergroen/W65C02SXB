;===============================================================================
; Peripheral Registers
;-------------------------------------------------------------------------------

ACIA_DATA	=	0		; Transmit/Receive Register
ACIA_SR		=	1		; Status Register
ACIA_CMD	=	2		; Command Register
ACIA_CR		=	3		; Control Register

ACIA_SR_IRQ	=	1<<7		; Interrupt (IRQ)
ACIA_SR_DSRB	=	1<<6		; Data Set Ready (0=Ready)
ACIA_SR_DCDB	=	1<<5		; Data Carrier Detect (0=Detected)
ACIA_SR_TDRE	=	1<<4		; Tranmitter Data Register Empty
ACIA_SR_RDRF	=	1<<3		; Receiver Data Register Full
ACIA_SR_OVRN	=	1<<2		; Overrun
ACIA_SR_FE	=	1<<1		; Framing Error
ACIA_SR_PE	=	1<<0		; Parity Error

ACIA_CMD_PMC1	=	1<<7
ACIA_CMD_PMC0	=	1<<6
ACIA_CMD_PME	=	1<<5
ACIA_CMD_REM	=	1<<4
ACIA_CMD_TIC1	=	1<<3
ACIA_CMD_TIC0	=	1<<2
ACIA_CMD_IRD	=	1<<1
ACIA_CMD_DTR	=	1<<0

ACIA_CR_SBN	=	1<<7
ACIA_CR_WL1	=	1<<6
ACIA_CR_WL0	=	1<<5
ACIA_CR_RCS	=	1<<4
ACIA_CR_SBR3	=	1<<3
ACIA_CR_SBR2	=	1<<2
ACIA_CR_SBR1	=	1<<1
ACIA_CR_SBR0	=	1<<0