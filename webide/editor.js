/**
 * Assembly Editor Integration
 * Handles the assembly editor UI and integration with the 65C02 assembler
 */

import { Assembler65C02 } from './assembler.js';

class AssemblyEditor {
    constructor() {
        this.assembler = new Assembler65C02();
        this.lastAssemblyResult = null;
        this.currentTab = 'main';
        this.initializeEventListeners();
        this.initializeTabs();
        // Set initial plain text content
        this.setInitialContent();
        // Load include file content
        this.loadIncludeContent();
    }
    
    setInitialContent() {
        const editor = document.getElementById('assemblyEditor');
        // Force clean slate - remove any cached HTML
        editor.innerHTML = '';
        const defaultCode = `; 65C02 Assembly Code
; Click "Load Example" for a sample program
; or start typing your own assembly code

        .org $1000

        LDA #$FF        ; Load $FF into accumulator
        STA $00         ; Store accumulator to address $00`;
        // Set as plain text only
        editor.textContent = defaultCode;
    }

    initializeTabs() {
        const tabButtons = document.querySelectorAll('.tab-button');
        tabButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const targetTab = e.target.dataset.tab;
                this.switchTab(targetTab);
            });
        });
    }

    switchTab(tabName) {
        // Update active states
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        
        document.querySelectorAll('.tab-content').forEach(content => {
            const contentId = content.id.replace('tab-', '');
            content.classList.toggle('active', contentId === tabName);
        });
        
        this.currentTab = tabName;
        
        // If switching to output tab and there's no assembly result, trigger assembly
        if (tabName === 'output' && !this.lastAssemblyResult) {
            this.assembleCode();
        }
    }

    loadIncludeContent() {
        // Set the include content directly (no external file needed)
        const includeEditor = document.getElementById('includeEditor');
        if (includeEditor) {
            includeEditor.textContent = this.getIncludeFileContent();
        }
    }

    getIncludeFileContent() {
        return `; ==============================================================================
; W65C02SXB Standard Include File
; ==============================================================================
; This file contains hardware definitions and useful utilities for the
; W65C02SXB development board.
; ==============================================================================

; ==============================================================================
; Configuration
; ==============================================================================

FOSC            = 8000000       ; Oscillator speed (8MHz)

; ==============================================================================
; Memory Map
; ==============================================================================

RAM_START       = $0000         ; RAM start address
RAM_END         = $7FFF         ; RAM end address (32KB)
ROM_START       = $8000         ; ROM start address
ROM_END         = $FFFF         ; ROM end address (32KB)

; CPU State area (used by debugger)
CPU_STATE       = $7E00         ; CPU state storage area

; ==============================================================================
; Peripheral Base Addresses
; ==============================================================================

ACIA1           = $7F80         ; ACIA (Serial) - optional
PIA1            = $7FA0         ; PIA (Parallel I/O)
VIA1            = $7FC0         ; VIA 1 (General purpose I/O)
VIA2            = $7FE0         ; VIA 2 (USB interface via FTDI FT245RL)

; ==============================================================================
; W65C51N ACIA (Asynchronous Communications Interface Adapter)
; ==============================================================================

; Register offsets
ACIA_DATA       = $00           ; Data register
ACIA_SR         = $01           ; Status register
ACIA_CMD        = $02           ; Command register
ACIA_CR         = $03           ; Control register

; ACIA1 registers
ACIA1_DATA      = ACIA1+ACIA_DATA
ACIA1_SR        = ACIA1+ACIA_SR
ACIA1_CMD       = ACIA1+ACIA_CMD
ACIA1_CR        = ACIA1+ACIA_CR

; ==============================================================================
; W65C21 PIA (Peripheral Interface Adapter)
; ==============================================================================

; Register offsets
PIA_ORA         = $00           ; Output Register A
PIA_DDRA        = $00           ; Data Direction Register A
PIA_CRA         = $01           ; Control Register A
PIA_ORB         = $02           ; Output Register B
PIA_DDRB        = $02           ; Data Direction Register B
PIA_CRB         = $03           ; Control Register B

; PIA1 registers
PIA1_ORA        = PIA1+PIA_ORA
PIA1_DDRA       = PIA1+PIA_DDRA
PIA1_CRA        = PIA1+PIA_CRA
PIA1_ORB        = PIA1+PIA_ORB
PIA1_DDRB       = PIA1+PIA_DDRB
PIA1_CRB        = PIA1+PIA_CRB

; ==============================================================================
; W65C22 VIA (Versatile Interface Adapter)
; ==============================================================================

; Register offsets
VIA_IRB         = $00           ; Input Register B
VIA_ORB         = $00           ; Output Register B
VIA_ORA         = $01           ; Output Register A
VIA_IRA         = $01           ; Input Register A
VIA_DDRB        = $02           ; Data Direction Register B
VIA_DDRA        = $03           ; Data Direction Register A
VIA_T1CL        = $04           ; Timer 1 Counter Low
VIA_T1CH        = $05           ; Timer 1 Counter High
VIA_T1LL        = $06           ; Timer 1 Latch Low
VIA_T1LH        = $07           ; Timer 1 Latch High
VIA_T2CL        = $08           ; Timer 2 Counter Low
VIA_T2CH        = $09           ; Timer 2 Counter High
VIA_SR          = $0A           ; Shift Register
VIA_ACR         = $0B           ; Auxiliary Control Register
VIA_PCR         = $0C           ; Peripheral Control Register
VIA_IFR         = $0D           ; Interrupt Flag Register
VIA_IER         = $0E           ; Interrupt Enable Register
VIA_ORAN        = $0F           ; Output Register A (no handshake)
VIA_IRAN        = $0F           ; Input Register A (no handshake)

; VIA1 registers (General purpose I/O)
VIA1_IRB        = VIA1+VIA_IRB
VIA1_ORB        = VIA1+VIA_ORB
VIA1_ORA        = VIA1+VIA_ORA
VIA1_IRA        = VIA1+VIA_IRA
VIA1_DDRB       = VIA1+VIA_DDRB
VIA1_DDRA       = VIA1+VIA_DDRA
VIA1_T1CL       = VIA1+VIA_T1CL
VIA1_T1CH       = VIA1+VIA_T1CH
VIA1_T1LL       = VIA1+VIA_T1LL
VIA1_T1LH       = VIA1+VIA_T1LH
VIA1_T2CL       = VIA1+VIA_T2CL
VIA1_T2CH       = VIA1+VIA_T2CH
VIA1_SR         = VIA1+VIA_SR
VIA1_ACR        = VIA1+VIA_ACR
VIA1_PCR        = VIA1+VIA_PCR
VIA1_IFR        = VIA1+VIA_IFR
VIA1_IER        = VIA1+VIA_IER
VIA1_ORAN       = VIA1+VIA_ORAN
VIA1_IRAN       = VIA1+VIA_IRAN

; VIA2 registers (USB interface)
VIA2_IRB        = VIA2+VIA_IRB
VIA2_ORB        = VIA2+VIA_ORB
VIA2_ORA        = VIA2+VIA_ORA
VIA2_IRA        = VIA2+VIA_IRA
VIA2_DDRB       = VIA2+VIA_DDRB
VIA2_DDRA       = VIA2+VIA_DDRA
VIA2_T1CL       = VIA2+VIA_T1CL
VIA2_T1CH       = VIA2+VIA_T1CH
VIA2_T1LL       = VIA2+VIA_T1LL
VIA2_T1LH       = VIA2+VIA_T1LH
VIA2_T2CL       = VIA2+VIA_T2CL
VIA2_T2CH       = VIA2+VIA_T2CH
VIA2_SR         = VIA2+VIA_SR
VIA2_ACR        = VIA2+VIA_ACR
VIA2_PCR        = VIA2+VIA_PCR
VIA2_IFR        = VIA2+VIA_IFR
VIA2_IER        = VIA2+VIA_IER
VIA2_ORAN       = VIA2+VIA_ORAN
VIA2_IRAN       = VIA2+VIA_IRAN

; ==============================================================================
; USB Communication (via VIA2 + FTDI FT245RL)
; ==============================================================================
; VIA2 Port B control signals for FT245RL:
USB_TXE         = $01           ; Bit 0: TXE# - Low when can transmit
USB_RXF         = $02           ; Bit 1: RXF# - Low when data available
USB_WR          = $04           ; Bit 2: WR - Write strobe (active high)
USB_RD          = $08           ; Bit 3: RD# - Read strobe (active low)

; VIA2 Port A is the 8-bit data bus to/from FT245RL

; ==============================================================================
; Processor Status Register Flags
; ==============================================================================

P_CARRY         = $01           ; Carry flag
P_ZERO          = $02           ; Zero flag
P_IRQ_DISABLE   = $04           ; IRQ disable flag
P_DECIMAL       = $08           ; Decimal mode flag
P_BREAK         = $10           ; Break flag
P_OVERFLOW      = $40           ; Overflow flag
P_NEGATIVE      = $80           ; Negative flag

; ==============================================================================
; Useful ASCII Constants
; ==============================================================================

ASCII_NUL       = $00           ; Null
ASCII_BEL       = $07           ; Bell
ASCII_BS        = $08           ; Backspace
ASCII_TAB       = $09           ; Tab
ASCII_LF        = $0A           ; Line feed
ASCII_CR        = $0D           ; Carriage return
ASCII_ESC       = $1B           ; Escape
ASCII_SPACE     = $20           ; Space
ASCII_DEL       = $7F           ; Delete

; ==============================================================================
; End of W65C02SXB Include File
; ==============================================================================`;
    }

    initializeEventListeners() {
        const assembleButton = document.getElementById('assembleButton');
        const uploadButton = document.getElementById('uploadButton');
        const exampleButton = document.getElementById('exampleButton');
        const setPcButton = document.getElementById('setPcButton');
        const viewIncludeBtn = document.getElementById('viewIncludeBtn');
        const assemblyEditor = document.getElementById('assemblyEditor');
        const showOutputBtn = document.getElementById('showOutputBtn');

        assembleButton.addEventListener('click', () => this.assembleCode());
        uploadButton.addEventListener('click', () => this.uploadToSBC());
        setPcButton.addEventListener('click', () => this.setPCToStart());
        
        // Example selector dropdown
        const exampleSelector = document.getElementById('exampleSelector');
        if (exampleSelector) {
            exampleSelector.addEventListener('change', (e) => {
                const example = e.target.value;
                if (example) {
                    this.loadExample(example);
                    // Reset dropdown to placeholder
                    e.target.value = '';
                }
            });
        }
        
        // View include file
        if (viewIncludeBtn) {
            viewIncludeBtn.addEventListener('click', () => this.showIncludeDialog());
        }
        
        // Show output dialog
        if (showOutputBtn) {
            showOutputBtn.addEventListener('click', () => this.showAssemblyDialog());
        }
        
        // Assembly dialog close handlers
        const assemblyDialog = document.getElementById('assemblyDialog');
        const closeAssemblyDialog = document.getElementById('closeAssemblyDialog');
        const closeAssemblyDialogBtn = document.getElementById('closeAssemblyDialogBtn');
        
        if (closeAssemblyDialog) {
            closeAssemblyDialog.addEventListener('click', () => assemblyDialog.close());
        }
        if (closeAssemblyDialogBtn) {
            closeAssemblyDialogBtn.addEventListener('click', () => assemblyDialog.close());
        }
        
        // Include dialog close handlers
        const includeDialog = document.getElementById('includeDialog');
        const closeIncludeDialog = document.getElementById('closeIncludeDialog');
        const closeIncludeDialogBtn = document.getElementById('closeIncludeDialogBtn');
        const copyIncludeBtn = document.getElementById('copyIncludeBtn');
        
        if (closeIncludeDialog) {
            closeIncludeDialog.addEventListener('click', () => includeDialog.close());
        }
        if (closeIncludeDialogBtn) {
            closeIncludeDialogBtn.addEventListener('click', () => includeDialog.close());
        }
        if (copyIncludeBtn) {
            copyIncludeBtn.addEventListener('click', () => this.copyIncludeToClipboard());
        }
        
        // Keyboard shortcuts
        assemblyEditor.addEventListener('keydown', (e) => {
            // Ctrl+Enter or Cmd+Enter to assemble
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                this.assembleCode();
            }
            // Ctrl+Shift+Enter or Cmd+Shift+Enter to assemble and upload
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter') {
                e.preventDefault();
                this.assembleCode();
                if (this.lastAssemblyResult && this.lastAssemblyResult.success) {
                    this.uploadToSBC();
                }
            }
        });
    }

    assembleCode() {
        const sourceCode = document.getElementById('assemblyEditor').textContent;
        const addressInput = document.getElementById('assemblyAddress').value;
        const resultDiv = document.getElementById('assemblyResult');
        const uploadButton = document.getElementById('uploadButton');
        const assembleButton = document.getElementById('assembleButton');

        // Visual feedback
        if (assembleButton) {
            assembleButton.disabled = true;
            assembleButton.textContent = 'Assembling...';
        }

        if (!sourceCode.trim()) {
            resultDiv.innerHTML = '<span class="warning">No code to assemble</span>';
            uploadButton.disabled = true;
            if (assembleButton) {
                assembleButton.disabled = false;
                assembleButton.textContent = 'Assemble';
            }
            return;
        }

        // Parse the load address
        let loadAddress = 0x1000; // Default
        if (addressInput.trim()) {
            loadAddress = this.parseHexAddress(addressInput);
            if (loadAddress === null) {
                resultDiv.innerHTML = '<span class="error">Invalid load address format</span>';
                uploadButton.disabled = true;
                return;
            }
        }

        // Validate address is in RAM range (0x0000 - 0x7FFF)
        if (loadAddress < 0x0000 || loadAddress > 0x7FFF) {
            resultDiv.innerHTML = '<span class="error">Load address must be in RAM range (0000-7FFF)</span>';
            uploadButton.disabled = true;
            return;
        }

        try {
            // Assemble the code (synchronous with built-in symbols)
            this.lastAssemblyResult = this.assembler.assemble(sourceCode, loadAddress);
            
            if (this.lastAssemblyResult.success) {
                this.displaySuccessfulAssembly();
                uploadButton.disabled = false;
                
                // Auto-switch to output tab on successful assembly
                setTimeout(() => this.switchTab('output'), 200);
            } else {
                this.displayAssemblyErrors();
                uploadButton.disabled = true;
                
                // Auto-switch to output tab on errors
                setTimeout(() => this.switchTab('output'), 200);
            }
        } catch (error) {
            const resultDiv = document.getElementById('assemblyResult');
            resultDiv.innerHTML = `<span class="error">Assembly failed: ${error.message}</span>`;
            uploadButton.disabled = true;
            
            // Auto-switch to output tab on errors
            setTimeout(() => this.switchTab('output'), 200);
        } finally {
            // Restore button state
            if (assembleButton) {
                assembleButton.disabled = false;
                assembleButton.textContent = '✓ Assemble';
                setTimeout(() => {
                    assembleButton.textContent = 'Assemble';
                }, 1000);
            }
        }
    }

    showAssemblyDialog() {
        const dialog = document.getElementById('assemblyDialog');
        const dialogContent = document.getElementById('assemblyDialogContent');
        const resultDiv = document.getElementById('assemblyResult');
        
        if (dialog && dialogContent) {
            // Copy content to dialog
            dialogContent.innerHTML = resultDiv.innerHTML;
            dialog.showModal();
        }
    }

    async setPCToStart() {
        if (!this.lastAssemblyResult || !this.lastAssemblyResult.success) {
            console.warn('No successful assembly to set PC');
            return false;
        }

        if (!window.readMemory || !window.writeMemory) {
            console.warn('Serial connection not available');
            return false;
        }

        try {
            const startAddress = this.lastAssemblyResult.startAddress;
            const setPcButton = document.getElementById('setPcButton');
            
            // Show status
            if (setPcButton) {
                setPcButton.textContent = 'Setting PC...';
                setPcButton.disabled = true;
            }

            // Read current CPU state
            const stateAddress = 0x7E00;
            const state = await window.readMemory(stateAddress, 16);
            
            if (!state || state.length < 16) {
                throw new Error('Failed to read CPU state');
            }

            // Update PC in state (only write PC bytes to avoid corrupting other registers)
            const pcBytes = [startAddress & 0xFF, (startAddress >> 8) & 0xFF];
            await window.writeMemory(stateAddress + 6, pcBytes);  // Only write PC at offset 6
            
            // Update local state copy for UI display
            state[6] = startAddress & 0xFF;
            state[7] = (startAddress >> 8) & 0xFF;
            
            // Update UI with full CPU state (not just PC)
            if (window.updateRegistersDisplay) {
                window.updateRegistersDisplay(state);
            } else {
                // Fallback: just update PC field
                const pcInput = document.getElementById('pc');
                if (pcInput) {
                    pcInput.value = startAddress.toString(16).padStart(4, '0');
                }
            }

            console.log(`PC set to $${startAddress.toString(16).toUpperCase().padStart(4, '0')}`);
            return true;

        } catch (error) {
            console.error('Failed to set PC:', error);
            const resultDiv = document.getElementById('assemblyResult');
            if (resultDiv) {
                resultDiv.innerHTML += `\n<span class="error">✗ Failed to set PC: ${error.message}</span>`;
            }
            return false;
        } finally {
            const setPcButton = document.getElementById('setPcButton');
            if (setPcButton) {
                setPcButton.textContent = 'Set PC to Start';
                setPcButton.disabled = false;
            }
        }
    }

    displaySuccessfulAssembly() {
        const result = this.lastAssemblyResult;
        const resultDiv = document.getElementById('assemblyResult');
        
        // Add timestamp for visual feedback
        const now = new Date();
        const timestamp = now.toLocaleTimeString();
        
        let output = `<span class="success">✓ Assembly successful (${timestamp})</span>\n\n`;
        
        // Display assembly information
        output += `Load Address: $${result.startAddress.toString(16).toUpperCase().padStart(4, '0')}\n`;
        output += `End Address:  $${result.endAddress.toString(16).toUpperCase().padStart(4, '0')}\n`;
        output += `Size: ${result.binary.length} bytes\n\n`;

        // Display binary data in hex dump format
        if (result.binary.length > 0) {
            output += 'Machine Code:\n';
            let address = result.startAddress;
            for (let i = 0; i < result.binary.length; i += 16) {
                const chunk = result.binary.slice(i, i + 16);
                const hexBytes = chunk.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
                output += `$${address.toString(16).toUpperCase().padStart(4, '0')}: ${hexBytes}\n`;
                address += chunk.length;
            }
        }

        // Display labels if any
        if (result.labels.size > 0) {
            output += '\nLabels:\n';
            for (const [label, address] of result.labels) {
                output += `${label}: $${address.toString(16).toUpperCase().padStart(4, '0')}\n`;
            }
        }

        // Display loaded symbols from include files
        if (result.symbols && result.symbols.size > 0) {
            output += '\nSymbols from includes:\n';
            const sortedSymbols = Array.from(result.symbols.entries()).sort((a, b) => a[0].localeCompare(b[0]));
            let count = 0;
            for (const [symbol, value] of sortedSymbols) {
                output += `${symbol} = $${value.toString(16).toUpperCase().padStart(2, '0')}  `;
                count++;
                if (count % 4 === 0) output += '\n';
            }
            if (count % 4 !== 0) output += '\n';
        }

        // Display warnings if any
        if (result.warnings.length > 0) {
            output += '\nWarnings:\n';
            result.warnings.forEach(warning => {
                output += `<span class="warning">Line ${warning.line}: ${warning.message}</span>\n`;
            });
        }

        resultDiv.innerHTML = output;
    }

    displayAssemblyErrors() {
        const result = this.lastAssemblyResult;
        const resultDiv = document.getElementById('assemblyResult');
        
        let output = '<span class="error">✗ Assembly failed</span>\n\n';
        
        if (result.errors.length > 0) {
            output += 'Errors:\n';
            result.errors.forEach(error => {
                output += `<span class="error">Line ${error.line}: ${error.message}</span>\n`;
            });
        }

        if (result.warnings.length > 0) {
            output += '\nWarnings:\n';
            result.warnings.forEach(warning => {
                output += `<span class="warning">Line ${warning.line}: ${warning.message}</span>\n`;
            });
        }

        resultDiv.innerHTML = output;
    }

    async uploadToSBC() {
        if (!this.lastAssemblyResult || !this.lastAssemblyResult.success) {
            alert('No successful assembly to upload');
            return;
        }

        if (!window.sendCommand) {
            alert('Serial connection not available. Please connect to the SBC first.');
            return;
        }

        try {
            const result = this.lastAssemblyResult;
            const address = result.startAddress;
            const hexAddress = address.toString(16);

            // Show upload progress
            const resultDiv = document.getElementById('assemblyResult');
            const originalContent = resultDiv.innerHTML;
            resultDiv.innerHTML = originalContent + '\n\n<span class="warning">Uploading to SBC...</span>';

            // Convert binary data to hex strings for the write command
            const hexBytes = result.binary.map(b => b.toString(16).padStart(2, '0'));
            
            // Build command array: ['write', address, byte1, byte2, ...]
            const writeCommand = ['write', hexAddress, ...hexBytes];
            
            // Use the existing sendCommand functionality
            await window.sendCommand(writeCommand);

            // Store program info for Run function
            window.lastUploadedProgram = {
                address: address,
                size: result.binary.length
            };

            // Update display with success message and quick actions
            const addrHex = address.toString(16).toUpperCase().padStart(4, '0');
            resultDiv.innerHTML = originalContent + 
                `\n\n<span class="success">✓ Successfully uploaded to SBC at $${addrHex}</span>` +
                `\n<div style="margin-top: 8px;">` +
                `<button id="quickSetPC" class="button" style="font-size: 0.9em; padding: 4px 12px;">Set PC to $${addrHex}</button> ` +
                `<button id="quickRun" class="button" style="font-size: 0.9em; padding: 4px 12px;">Run</button> ` +
                `<button id="quickStep" class="button" style="font-size: 0.9em; padding: 4px 12px;">Step</button>` +
                `</div>`;

            // Enable Set PC button after successful upload
            const setPcButton = document.getElementById('setPcButton');
            if (setPcButton) {
                setPcButton.disabled = false;
            }

            // Wire up quick action buttons
            const quickSetPC = document.getElementById('quickSetPC');
            const quickRun = document.getElementById('quickRun');
            const quickStep = document.getElementById('quickStep');
            
            if (quickSetPC) {
                quickSetPC.addEventListener('click', async () => {
                    quickSetPC.disabled = true;
                    quickSetPC.textContent = 'Setting...';
                    await this.setPCToStart();
                    quickSetPC.textContent = '✓ PC Set';
                });
            }
            
            if (quickRun) {
                quickRun.addEventListener('click', async () => {
                    await this.setPCToStart();
                    const runBtn = document.getElementById('runButton');
                    if (runBtn) runBtn.click();
                });
            }
            
            if (quickStep) {
                quickStep.addEventListener('click', async () => {
                    await this.setPCToStart();
                    const stepBtn = document.getElementById('stepButton');
                    if (stepBtn) stepBtn.click();
                });
            }

        } catch (error) {
            const resultDiv = document.getElementById('assemblyResult');
            resultDiv.innerHTML += `\n\n<span class="error">Upload failed: ${error.message}</span>`;
        }
    }

    parseHexAddress(addressStr) {
        // Remove $ prefix if present
        let cleanStr = addressStr.trim().replace(/^\$/, '');
        
        // Parse as hex
        const parsed = parseInt(cleanStr, 16);
        
        if (isNaN(parsed)) {
            return null;
        }
        
        return parsed;
    }

    loadExample(exampleName) {
        switch (exampleName) {
            case 'basic':
                this.loadBasicExample();
                break;
            case 'include':
                this.loadIncludeExample();
                break;
            case 'loop':
                this.loadLoopExample();
                break;
            case 'blink':
                this.loadBlinkLedExample();
                break;
            case 'blink-pia':
                this.loadBlinkLedPiaExample();
                break;
            default:
                console.warn('Unknown example:', exampleName);
        }
    }

    loadBasicExample() {
        const editor = document.getElementById('assemblyEditor');
        const basicCode = `; Basic 65C02 Assembly Example
; Simple program demonstrating basic operations

        .org $1000

        LDA #$FF        ; Load $FF into accumulator
        STA $00         ; Store accumulator to address $00`;
        
        editor.textContent = basicCode;
        document.getElementById('assemblyAddress').value = '1000';
        this.switchTab('main');
    }

    loadIncludeExample() {
        const editor = document.getElementById('assemblyEditor');
        const exampleCode = `; 65C02 Assembly Example - Using W65C02SXB Include File
; This example demonstrates using constants from the include file
; Load address: $1000

        .include "w65c02sxb.inc"
        
        .org $1000

start:
        LDA #P_CARRY    ; Load carry flag constant from include
        STA $0200       ; Store at address $0200
        
        LDA #USB_TXE    ; Load USB TXE bit constant
        STA $0201       ; Store at address $0201
        
        LDX #P_ZERO     ; Load zero flag constant
        STX $0202       ; Store at address $0202
        
        ; Test VIA2 base address
        LDA #$55
        STA VIA2        ; Write to VIA2 Port B (USB control)
        
        ; Program finished - jump back to SXB main program loop
        JMP $81DB       ; Jump to main program loop in SXB firmware

; End of program`;
        
        editor.textContent = exampleCode;
        document.getElementById('assemblyAddress').value = '1000';
        this.switchTab('main');
    }

    loadLoopExample() {
        const editor = document.getElementById('assemblyEditor');
        const loopCode = `; Loop Example - Countdown
; Demonstrates loops and branching

        .org $1000

        LDX #$0A        ; Load 10 into X register
loop:
        DEX             ; Decrement X
        BNE loop        ; Branch if not zero
        
        ; Loop finished
        LDA #$42        ; Load success value
        STA $0200       ; Store result`;
        
        editor.textContent = loopCode;
        document.getElementById('assemblyAddress').value = '1000';
        this.switchTab('main');
    }

    loadBlinkLedExample() {
        const editor = document.getElementById('assemblyEditor');
        const blinkCode = `; VIA1 LED Blink Example
; Blinks an LED connected to VIA1 Port A, Pin 0 (PA0)
; Uses VIA1 Timer 1 for delay timing
;
; Hardware Setup:
;   Connect LED (with 330Ω resistor) between VIA1 PA0 and GND
;   PA0 high = LED on, PA0 low = LED off
;
; This example demonstrates using the W65C02SXB include file
; for hardware register definitions

        .include "w65c02sxb.inc"

; Application-specific constants
PA0_BIT     = $01           ; Bit 0 of Port A
T1_FLAG     = $40           ; Timer 1 interrupt flag (bit 6)
        
        .org $1000

start:
        ; Initialize VIA1 Port A
        ; Set PA0 as output, all other pins as input
        LDA #PA0_BIT        ; Only bit 0 set
        STA VIA1_DDRA       ; Configure PA0 as output
        
        ; Disable Timer 1 interrupts (we'll poll the flag)
        LDA #T1_FLAG        ; Bit 7=0 (clear), bit 6=1 (T1)
        STA VIA1_IER        ; Disable T1 interrupt
        
        ; Start with LED off
        LDA #$00
        STA VIA1_ORA        ; Clear PA0 (LED off)

; Main blink loop
blink_loop:
        ; Turn LED ON
        LDA VIA1_ORA        ; Read current Port A state
        ORA #PA0_BIT        ; Set bit 0 high
        STA VIA1_ORA        ; Write back (LED on)
        
        JSR delay_500ms     ; Wait 500ms
        
        ; Turn LED OFF
        LDA VIA1_ORA        ; Read current Port A state
        AND #~PA0_BIT       ; Clear bit 0 ($FE)
        STA VIA1_ORA        ; Write back (LED off)
        
        JSR delay_500ms     ; Wait 500ms
        
        JMP blink_loop      ; Repeat forever

;===============================================================================
; delay_500ms - Delay approximately 500 milliseconds using Timer 1
;-------------------------------------------------------------------------------
; Uses Timer 1 in one-shot mode, polling the interrupt flag
; At 8MHz: 500ms = 4,000,000 cycles
; Timer is 16-bit max (65,535), so we run it multiple times
; Strategy: 61 cycles of 65,000 each ≈ 3,965,000 cycles ≈ 495ms
;===============================================================================
delay_500ms:
        LDX #61             ; Run timer 61 times
        
delay_outer:
        ; Set Timer 1 to 65,000 cycles ($FDE8)
        LDA #$E8            ; Low byte
        STA VIA1_T1CL       ; Write low byte
        LDA #$FD            ; High byte
        STA VIA1_T1CH       ; Write high byte (starts timer)
        
delay_wait:
        ; Poll Timer 1 flag
        LDA VIA1_IFR        ; Read interrupt flags
        AND #T1_FLAG        ; Test Timer 1 flag (bit 6)
        BEQ delay_wait      ; Loop until flag set
        
        ; Clear flag by reading T1CL
        LDA VIA1_T1CL       ; Clear Timer 1 flag
        
        DEX                 ; Decrement loop counter
        BNE delay_outer     ; Continue if more cycles needed
        
        RTS                 ; Return

; End of program`;
        
        editor.textContent = blinkCode;
        document.getElementById('assemblyAddress').value = '1000';
        this.switchTab('main');
    }

    loadBlinkLedPiaExample() {
        const editor = document.getElementById('assemblyEditor');
        const blinkCode = `; PIA1 LED Blink Example
; Blinks an LED connected to PIA1 Port A, Pin 0 (PA0)
; Uses software delay loop for timing
;
; Hardware Setup:
;   Connect LED (with 330Ω resistor) between PIA1 PA0 and GND
;   PA0 high = LED on, PA0 low = LED off
;
; This example demonstrates using the W65C21 PIA chip
; PIA doesn't have timers, so we use a software delay loop

        .include "w65c02sxb.inc"

; Application-specific constants
PA0_BIT     = $01           ; Bit 0 of Port A
CR_DDR      = $00           ; Control register: access DDR (bit 2 = 0)
CR_DATA     = $04           ; Control register: access data (bit 2 = 1)
        
        .org $1000

start:
        ; Initialize PIA1 Port A
        ; Step 1: Set CRA to access DDRA (bit 2 = 0)
        LDA #CR_DDR         ; CRA = $00 (access DDR)
        STA PIA1_CRA        ; Configure for DDR access
        
        ; Step 2: Set PA0 as output in DDRA
        LDA #PA0_BIT        ; Only bit 0 set
        STA PIA1_DDRA       ; PA0 = output, others = input
        
        ; Step 3: Set CRA to access data register (bit 2 = 1)
        LDA #CR_DATA        ; CRA = $04 (access data)
        STA PIA1_CRA        ; Configure for data access
        
        ; Step 4: Start with LED off
        LDA #$00
        STA PIA1_ORA        ; Clear PA0 (LED off)

; Main blink loop
blink_loop:
        ; Turn LED ON
        LDA PIA1_ORA        ; Read current Port A state
        ORA #PA0_BIT        ; Set bit 0 high
        STA PIA1_ORA        ; Write back (LED on)
        
        JSR delay_500ms     ; Wait ~500ms
        
        ; Turn LED OFF
        LDA PIA1_ORA        ; Read current Port A state
        AND #~PA0_BIT       ; Clear bit 0 ($FE)
        STA PIA1_ORA        ; Write back (LED off)
        
        JSR delay_500ms     ; Wait ~500ms
        
        JMP blink_loop      ; Repeat forever

;===============================================================================
; delay_500ms - Software delay of approximately 500 milliseconds
;-------------------------------------------------------------------------------
; Uses nested loops for delay timing
; At 8MHz: Each loop iteration takes ~14 cycles
; Outer loop: 200 iterations
; Inner loop: 2857 iterations
; Total: 200 × 2857 × 14 ≈ 8,000,000 cycles = 1 second
; So we run half: 100 outer loops ≈ 500ms
;===============================================================================
delay_500ms:
        LDX #100            ; Outer loop: 100 iterations
        
delay_outer:
        LDY #$00            ; Inner loop: 256 iterations (0-255)
        
delay_inner:
        NOP                 ; Burn some cycles
        NOP                 ; 2 cycles each
        DEY                 ; 2 cycles
        BNE delay_inner     ; 3 cycles (2 if not taken)
        
        DEX                 ; Decrement outer loop
        BNE delay_outer     ; Continue if not done
        
        RTS                 ; Return

; End of program

; Key differences between PIA and VIA:
; - PIA has no built-in timers (must use software delays)
; - PIA uses control register bit 2 to switch between DDR and data access
; - PIA is simpler but less versatile than VIA`;
        
        editor.textContent = blinkCode;
        document.getElementById('assemblyAddress').value = '1000';
        this.switchTab('main');
    }

    insertExampleCode() {
        const editor = document.getElementById('assemblyEditor');
        const exampleCode = `; 65C02 Assembly Example - Using W65C02SXB Include File
; This example demonstrates using constants from the include file
; Load address: $1000

        .include "w65c02sxb.inc"
        
        .org $1000

start:
        LDA #P_CARRY    ; Load carry flag constant from include
        STA $0200       ; Store at address $0200
        
        LDA #USB_TXE    ; Load USB TXE bit constant
        STA $0201       ; Store at address $0201
        
        LDX #P_ZERO     ; Load zero flag constant
        STX $0202       ; Store at address $0202
        
        ; Test VIA2 base address
        LDA #$55
        STA VIA2        ; Write to VIA2 Port B (USB control)

; End of program`;
        
        editor.textContent = exampleCode;
        
        // Set appropriate load address
        document.getElementById('assemblyAddress').value = '1000';
        
        this.assembleCode();
    }

    // Show include file dialog
    showIncludeDialog() {
        const dialog = document.getElementById('includeDialog');
        const content = document.getElementById('includeDialogContent');
        
        if (!dialog || !content) {
            console.error('Include dialog elements not found');
            return;
        }
        
        content.textContent = this.getIncludeFileContent();
        dialog.showModal();
    }

    // Copy include file content to clipboard
    async copyIncludeToClipboard() {
        const content = document.getElementById('includeDialogContent');
        
        if (!content || !content.textContent) {
            console.error('No include content to copy');
            return;
        }
        
        try {
            await navigator.clipboard.writeText(content.textContent);
            
            // Visual feedback
            const copyBtn = document.getElementById('copyIncludeBtn');
            if (copyBtn) {
                const originalText = copyBtn.textContent;
                copyBtn.textContent = 'Copied!';
                copyBtn.style.backgroundColor = '#4CAF50';
                
                setTimeout(() => {
                    copyBtn.textContent = originalText;
                    copyBtn.style.backgroundColor = '';
                }, 2000);
            }
            
            console.log('Include file copied to clipboard');
            
        } catch (error) {
            console.error('Failed to copy to clipboard:', error);
            alert('Failed to copy to clipboard. Please select and copy manually.');
        }
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.assemblyEditor = new AssemblyEditor();
});

// Export for potential external use
export { AssemblyEditor };
