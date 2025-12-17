;===============================================================================
; Peripheral Registers
;-------------------------------------------------------------------------------

VIA_ORB		=	$00
VIA_IRB		=	$00
VIA_ORA		=	$01
VIA_IRA		=	$01
VIA_DDRB	=	$02
VIA_DDRA	=	$03
VIA_T1CL	=	$04
VIA_T1CH	=	$05
VIA_T1LL	=	$06
VIA_T1LH	=	$07
VIA_T2CL	=	$08
VIA_T2CH	=	$09
VIA_SR		=	$0a
VIA_ACR		=	$0b
VIA_PCR		=	$0c
VIA_IFR		=	$0d
VIA_IER		=	$0e
VIA_ORAN	=	$0f
VIA_IRAN	=	$0f

; ACR Register Bits

VIA_ACR_T1C1	=	$80
VIA_ACR_T1C0	=	$40
VIA_ACR_T2C	=	$20
VIA_ACR_SRC2	=	$10
VIA_ACR_SRC1	=	$08
VIA_ACR_SRC0	=	$04
VIA_ACR_PA	=	$02
VIA_ACR_PB	=	$01

; PCR Register Bits

VIA_PCR_CB2C2	=	$80
VIA_PCR_CB2C1	=	$40
VIA_PCR_CB2C0	=	$20
VIA_PCR_CB1C	=	$10
VIA_PCR_CA2C2	=	$08
VIA_PCR_CA2C1	=	$04
VIA_PCR_CA2C0	=	$02
VIA_PCR_CA1C	=	$01

; IFR Register Bits

VIA_IFR_IRQ	=	$80
VIA_IFR_T1	=	$40
VIA_IFR_T2	=	$20
VIA_IFR_CB1	=	$10
VIA_IFR_CB2	=	$08
VIA_IFR_SR	=	$04
VIA_IFR_CA1	=	$02
VIA_IFR_CA2	=	$01

; IER Register Bits

VIA_IER_SET	=	$80
VIA_IER_T1	=	$40
VIA_IER_T2	=	$20
VIA_IER_CB1	=	$10
VIA_IER_CB2	=	$08
VIA_IER_SR	=	$04
VIA_IER_CA1	=	$02
VIA_IER_CA2	=	$01
