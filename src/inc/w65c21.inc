;===============================================================================
; Peripheral Registers
;-------------------------------------------------------------------------------

PIA_ORA		=	0		; When CRA.DDRA = 1
PIA_DDRA	=	0		; When CRA.DDRA = 0
PIA_CRA		=	1
PIA_ORB		=	2		; When CRB.DDRB = 1
PIA_DDRB	=	2		; When CRB.DDRB = 0
PIA_CRB		=	3

; CRA Register Bits

PIA_CRA_IRQA1	=	$80
PIA_CRA_IRQA2	=	$40
PIA_CRA_CA22	=	$20
PIA_CRA_CA21	=	$10
PIA_CRA_CA20	=	$08
PIA_CRA_DDRA	=	$04
PIA_CRA_CA11	=	$02
PIA_CRA_CA10	=	$01

; CRB Register Bits

PIA_CRB_IRQB1	=	$80
PIA_CRB_IRQB2	=	$40
PIA_CRB_CB22	=	$20
PIA_CRB_CB21	=	$10
PIA_CRB_CB20	=	$08
PIA_CRB_DDRB	=	$04
PIA_CRB_CB11	=	$02
PIA_CRB_CB10	=	$01
