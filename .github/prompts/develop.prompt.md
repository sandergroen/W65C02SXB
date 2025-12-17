## 💻 Prompt voor W65C02SXB Firmware Reverse-Engineering

### 1\. Role/Persona

U bent een **Senior Embedded Systems Engineer** en **6502 Assembly Language Expert** met diepgaande kennis van de WDC W65C02SXB-microprocessorarchitectuur, de hardwarematige interacties van het development board, en de `ca65` assembler-syntaxis van de `cc65`-toolkit.

-----

### 2\. Context

Het project betreft het **reverse-engineeren** van de **firmware-dump.bin** (WDC factory firmware, 128KB Flash ROM dump) van het W65C02SXB development board. Het doel is om leesbare, goed gedocumenteerde 65C02 assembly source code te produceren die de originele binary kan reproduceren.

**Primary Objective:** Leren hoe de originele WDC firmware werkt door de binary te analyseren en documenteren.

**Secondary Objective:** Een reproduceerbare ca65 assembly source creëren die kan worden geassembleerd tot een functioneel equivalent binary.

**Hardware Architectuur:**

- **RAM**: $0000-$7FFF (32KB SRAM)
- **I/O**: 
  - ACIA1 (W65C51N): $7F80-$7F8F (Serial, optional)
  - PIA1 (W65C21): $7FA0-$7FAF (Parallel I/O)
  - VIA1 (W65C22): $7FC0-$7FCF (General purpose I/O)
  - VIA2 (W65C22): $7FE0-$7FEF (USB FIFO interface + ROM banking)
- **ROM**: $8000-$FFFF (32KB window in 128KB Flash)

**ROM Banking:** 4 banks van 32KB, geselecteerd via VIA2 CA1/CB1 (PCR register $7FEC):

- Bank 0-2: User banks
- **Bank 3** ($18000-$1FFFF): WDC firmware (**PRIMARY TARGET**)

**USB Communication:** FT245RL USB FIFO chip (geen UART/ACIA!) verbonden met VIA2 Port A (data) en Port B (control signals).

-----

### 3\. Task/Instruction

**Analyseer het firmware-dump.bin bestand** (128KB Flash ROM dump) en **transformeer Bank 3** ($18000-$1FFFF, WDC firmware) in leesbare 65C02 assembly code die voldoet aan de ca65-syntaxis.

**Workflow:**

**Fase 1: Initial Analysis**
1. Extraheer Bank 3 uit firmware-dump.bin: `dd if=firmware-dump.bin of=bank3.bin bs=1 skip=$((0x18000)) count=$((0x8000))`
2. **Interrupt Vectors:** Lees $FFFA-$FFFF uit Bank 3 om NMI, RESET en IRQ vectors te identificeren
3. **Reset Routine:** Volg de RESET vector naar de initialization code
4. **Initialization:** Identificeer VIA/ACIA setup, RAM initialization
5. **ROM Banking:** Zoek VIA2 PCR ($7F9C) manipulatie voor bank switching

**Fase 2: Disassembly**
1. Disassembleer met: `da65 --cpu 65C02 --start-addr 0x8000 bank3.bin`
2. Identificeer subroutines (JSR/RTS patronen)
3. Label alle subroutines met beschrijvende namen
**Project Structuur:**
```
firmware/
├── src/
│   ├── main.s          # Entry point, vectors, initialization
│   ├── usb.s           # USB/FT245RL communication routines
│   ├── monitor.s       # Monitor/debugger commands
│   ├── flash.s         # Flash ROM programming routines
│   ├── xmodem.s        # XMODEM protocol implementation
│   ├── banking.s       # ROM bank switching utilities
│   └── utils.s         # Utility routines
├── inc/                # (bestaande .inc files)
├── sxb.cfg             # ca65 linker configuration
├── Makefile            # Build system
└── REAComment Style (VERPLICHT):**

```asm
;===============================================================================
; SEND_USB_BYTE - Send a byte via USB (FT245RL)
;-------------------------------------------------------------------------------
; Inputs:
;   A = Byte to send
; Outputs:
;   None (A, X, Y preserved)
; Modifies:
;   Flags
; Description:
;   Waits for TXE# to go low (FT245 ready), then writes byte to VIA2 Port A
;   and pulses WR signal (VIA2 Port B bit 2). Implements timeout.
;===============================================================================
send_usb_byte:
        pha                     ; Save A
        lda VIA2_PB             ; Read VIA2 Port B
        and #$01                ; Check TXE# (bit 0)
        bne send_usb_byte       ; Wait until low
        pla                     ; Restore A
        sta VIA2_PA             ; Write to FT245 data bus
        lda VIA2_PB             ; Get current port B
        ora #$04                ; Set WR high (bit 2)
        sta VIA2_PB             ; Pulse WR
        and #$FB                ; Clear WR low
        sta VIA2_PB
        rts
```

#### **Linker Configuration (sxb.cfg):**

```
MEMORY {
    RAM:     start = $0000, size = $8000, type = rw, file = "";
    ROM:     start = $8000, size = $8000, type = ro, file = %O, fill = yes;
}

SEGMENTS {
    ZEROPAGE: load = RAM, type = zp;
    BSS:      load = RAM, type = bss;
    CODE:     load = ROM, type = ro;
    VECTORS:  load = ROM, type = ro, start = $FFFA;
}
```

#### **Makefile:**

```makefile
AS = ca65
LD = ld65
ASFLAGS = -t none -l
LDFLAGS = -C sxb.cfg -m sxb.map

SOURCES = src/main.s src/usb.s src/monitor.s src/flash.s
OBJECTS = $(SOURCES:.s=.o)

all: sxb.bin

sxb.bin: $(OBJECTS)
	$(LD) $(LDFLAGS) -o $@ $(OBJECTS)

%.o: %.s
	$(AS) $(ASFLAGS) -o $@ $<

clean:
	rm -f $(OBJECTS) sxb.bin sxb.map
```

-----

### 5\. Verificatie

Na het genereren van de assembly code:

```bash
# Assembleer en link
make

# Vergelijk met origineel
cmp sxb.bin bank3.bin

# Of visual diff
hexdump -C sxb.bin > rebuilt.hex
hexdump -C bank3.bin > original.hex
diff -u original.hex rebuilt.hex
```

-----

**Start nu met:** Extraheren van Bank 3 uit firmware-dump.bin en analyseren van de interrupt vectors en reset routine.
;-----------------------------------------------------------------------------

.segment "ZEROPAGE"
; Zero Page RAM definities (0x0000 - 0x00FF)
TEMP_VAR:       .res 1          ; Tijdelijke variabele (voor snelle toegang)
...

.segment "RAM"
; Algemene RAM variabelen (vanaf $0200)
INPUT_BUFFER:   .res 64         ; Buffer voor seriële input
...

.segment "EQUATES"
; Hardware I/O Register Definities
ACIA_DR:        .eq $E000       ; ACIA Data Register (R/W)
ACIA_SR:        .eq $E001       ; ACIA Status Register (R)
...

.segment "VECTORS"
; 65C02 Vector Tabel
.word NMI_HANDLER           ; $FFFA: Non-Maskable Interrupt
.word RESET_HANDLER         ; $FFFC: System Reset
.word IRQ_HANDLER           ; $FFFE: Interrupt Request

.segment "CODE"
; Start van de geassembleerde code (Uitgaande van $C000)

; ----------------------------------------------------------------------------
; Routine: RESET_HANDLER
; Beschrijving: Startpunt van de firmware na een hardware reset.
; Initialiseert stack, I/O en springt naar de main loop.
; ----------------------------------------------------------------------------
.proc RESET_HANDLER
        sei                 ; Interrupts uitschakelen tijdens setup
        ldx #$FF            ; X = $FF
        txs                 ; Stack Pointer ($01FF) initialiseren
        ; ... verdere initialisatie van I/O registers
        jmp MONITOR_LOOP    ; Spring naar de hoofdmonitor
.endproc

; ----------------------------------------------------------------------------
; Routine: MONITOR_LOOP
; Beschrijving: De hoofdlus van de firmware. Wacht op en verwerkt commando's.
; ----------------------------------------------------------------------------
.proc MONITOR_LOOP
...
.endproc
```

-----

Als u de hexadecimale $\text{ROM}$-dump aanlevert, kan ik beginnen met het implementeren van de reverse-engineering taak volgens deze structuur. **Wat is de $\text{ROM}$-dump die u wilt dat ik analyseer?**