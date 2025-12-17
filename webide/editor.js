/**
 * Assembly Editor Integration
 * Handles the assembly editor UI and integration with the 65C02 assembler
 */

import { Assembler65C02 } from './assembler.js';

class AssemblyEditor {
    constructor() {
        this.assembler = new Assembler65C02();
        this.lastAssemblyResult = null;
        this.initializeEventListeners();
        // Set initial plain text content
        this.setInitialContent();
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
        NOP             ; No operation
        BRK             ; Break`;
        // Set as plain text only
        editor.textContent = defaultCode;
    }

    initializeEventListeners() {
        const assembleButton = document.getElementById('assembleButton');
        const uploadButton = document.getElementById('uploadButton');
        const exampleButton = document.getElementById('exampleButton');
        const setPcButton = document.getElementById('setPcButton');
        const assemblyEditor = document.getElementById('assemblyEditor');

        assembleButton.addEventListener('click', () => this.assembleCode());
        uploadButton.addEventListener('click', () => this.uploadToSBC());
        exampleButton.addEventListener('click', () => this.insertExampleCode());
        setPcButton.addEventListener('click', () => this.setPCToStart());
        
        // Auto-assemble on code change (with debounce)
        let assemblyTimeout;
        assemblyEditor.addEventListener('input', () => {
            clearTimeout(assemblyTimeout);
            assemblyTimeout = setTimeout(() => this.assembleCode(), 1000);
        });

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

        if (!sourceCode.trim()) {
            resultDiv.innerHTML = '<span class="warning">No code to assemble</span>';
            uploadButton.disabled = true;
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
            // Assemble the code
            this.lastAssemblyResult = this.assembler.assemble(sourceCode, loadAddress);
            
            if (this.lastAssemblyResult.success) {
                this.displaySuccessfulAssembly();
                uploadButton.disabled = false;
            } else {
                this.displayAssemblyErrors();
                uploadButton.disabled = true;
            }
        } catch (error) {
            resultDiv.innerHTML = `<span class="error">Assembly failed: ${error.message}</span>`;
            uploadButton.disabled = true;
        }
    }

    async setPCToStart() {
        if (!this.lastAssemblyResult || !this.lastAssemblyResult.success) {
            alert('No successful assembly. Assemble code first.');
            return;
        }

        if (!window.readMemory || !window.writeMemory) {
            alert('Serial connection not available. Please connect to the SBC first.');
            return;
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

            // Show success
            const resultDiv = document.getElementById('assemblyResult');
            resultDiv.innerHTML += `\n\n<span class="success">✓ PC set to $${startAddress.toString(16).toUpperCase().padStart(4, '0')}</span>`;
            
            alert(`PC set to $${startAddress.toString(16).toUpperCase().padStart(4, '0')}\n\nYou can now use the Step button to debug your code!`);

        } catch (error) {
            alert(`Failed to set PC: ${error.message}`);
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
        
        let output = '<span class="success">✓ Assembly successful</span>\n\n';
        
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

            // Update display
            resultDiv.innerHTML = originalContent + '\n\n<span class="success">✓ Successfully uploaded to SBC</span>';

            // Enable Set PC button after successful upload
            const setPcButton = document.getElementById('setPcButton');
            if (setPcButton) {
                setPcButton.disabled = false;
            }

            // Optional: Execute the code if it starts at a reasonable address
            if (confirm(`Upload complete! Would you like to set PC to $${address.toString(16).toUpperCase().padStart(4, '0')} and start debugging?`)) {
                await this.setPCToStart();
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

    // Helper method to insert example code
    insertExampleCode() {
        const editor = document.getElementById('assemblyEditor');
        const exampleCode = `; 65C02 Assembly Example - Simple Counter Program
; This program counts from 0 to 15 and displays the count
; Load address: $1000

        .org $1000

start:
        LDA #$00        ; Initialize counter to 0
        STA counter     ; Store in counter variable

loop:
        LDA counter     ; Load current count
        STA $0200       ; Display count at address $0200
        
        CLC             ; Clear carry flag
        ADC #$01        ; Add 1 to accumulator
        STA counter     ; Store back to counter
        
        CMP #$10        ; Compare with 16 (hex $10)
        BNE loop        ; Branch if not equal to 16
        
        ; Program finished - jump back to SXB main program loop
        JMP $81DB       ; Jump to main program loop in SXB firmware

; Data section        
counter: .byte $00      ; Counter variable (1 byte)

; End of program`;
        
        editor.textContent = exampleCode;
        
        // Set appropriate load address
        document.getElementById('assemblyAddress').value = '1000';
        
        this.assembleCode();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.assemblyEditor = new AssemblyEditor();
});

// Export for potential external use
export { AssemblyEditor };
