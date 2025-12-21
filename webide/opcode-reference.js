/**
 * 65C02 Opcode Reference
 * Interactive opcode table with hover tooltips
 */

// 65C02 Opcode data (excluding illegal/undocumented opcodes)
const OPCODES_65C02 = {
    // Row 0
    0x00: { mnemonic: 'BRK', mode: 'impl', desc: 'Break' },
    0x01: { mnemonic: 'ORA', mode: 'X,ind', desc: 'OR with accumulator' },
    0x04: { mnemonic: 'TSB', mode: 'zpg', desc: 'Test and set bits' },
    0x05: { mnemonic: 'ORA', mode: 'zpg', desc: 'OR with accumulator' },
    0x06: { mnemonic: 'ASL', mode: 'zpg', desc: 'Arithmetic shift left' },
    0x07: { mnemonic: 'RMB0', mode: 'zpg', desc: 'Reset memory bit 0' },
    0x08: { mnemonic: 'PHP', mode: 'impl', desc: 'Push processor status' },
    0x09: { mnemonic: 'ORA', mode: '#', desc: 'OR with accumulator' },
    0x0A: { mnemonic: 'ASL', mode: 'A', desc: 'Arithmetic shift left' },
    0x0C: { mnemonic: 'TSB', mode: 'abs', desc: 'Test and set bits' },
    0x0D: { mnemonic: 'ORA', mode: 'abs', desc: 'OR with accumulator' },
    0x0E: { mnemonic: 'ASL', mode: 'abs', desc: 'Arithmetic shift left' },
    0x0F: { mnemonic: 'BBR0', mode: 'rel', desc: 'Branch on bit reset 0' },
    
    // Row 1
    0x10: { mnemonic: 'BPL', mode: 'rel', desc: 'Branch on plus' },
    0x11: { mnemonic: 'ORA', mode: 'ind,Y', desc: 'OR with accumulator' },
    0x12: { mnemonic: 'ORA', mode: '(zpg)', desc: 'OR with accumulator' },
    0x14: { mnemonic: 'TRB', mode: 'zpg', desc: 'Test and reset bits' },
    0x15: { mnemonic: 'ORA', mode: 'zpg,X', desc: 'OR with accumulator' },
    0x16: { mnemonic: 'ASL', mode: 'zpg,X', desc: 'Arithmetic shift left' },
    0x17: { mnemonic: 'RMB1', mode: 'zpg', desc: 'Reset memory bit 1' },
    0x18: { mnemonic: 'CLC', mode: 'impl', desc: 'Clear carry flag' },
    0x19: { mnemonic: 'ORA', mode: 'abs,Y', desc: 'OR with accumulator' },
    0x1A: { mnemonic: 'INC', mode: 'A', desc: 'Increment accumulator' },
    0x1C: { mnemonic: 'TRB', mode: 'abs', desc: 'Test and reset bits' },
    0x1D: { mnemonic: 'ORA', mode: 'abs,X', desc: 'OR with accumulator' },
    0x1E: { mnemonic: 'ASL', mode: 'abs,X', desc: 'Arithmetic shift left' },
    0x1F: { mnemonic: 'BBR1', mode: 'rel', desc: 'Branch on bit reset 1' },
    
    // Row 2
    0x20: { mnemonic: 'JSR', mode: 'abs', desc: 'Jump to subroutine' },
    0x21: { mnemonic: 'AND', mode: 'X,ind', desc: 'AND with accumulator' },
    0x24: { mnemonic: 'BIT', mode: 'zpg', desc: 'Test bits' },
    0x25: { mnemonic: 'AND', mode: 'zpg', desc: 'AND with accumulator' },
    0x26: { mnemonic: 'ROL', mode: 'zpg', desc: 'Rotate left' },
    0x27: { mnemonic: 'RMB2', mode: 'zpg', desc: 'Reset memory bit 2' },
    0x28: { mnemonic: 'PLP', mode: 'impl', desc: 'Pull processor status' },
    0x29: { mnemonic: 'AND', mode: '#', desc: 'AND with accumulator' },
    0x2A: { mnemonic: 'ROL', mode: 'A', desc: 'Rotate left' },
    0x2C: { mnemonic: 'BIT', mode: 'abs', desc: 'Test bits' },
    0x2D: { mnemonic: 'AND', mode: 'abs', desc: 'AND with accumulator' },
    0x2E: { mnemonic: 'ROL', mode: 'abs', desc: 'Rotate left' },
    0x2F: { mnemonic: 'BBR2', mode: 'rel', desc: 'Branch on bit reset 2' },
    
    // Row 3
    0x30: { mnemonic: 'BMI', mode: 'rel', desc: 'Branch on minus' },
    0x31: { mnemonic: 'AND', mode: 'ind,Y', desc: 'AND with accumulator' },
    0x32: { mnemonic: 'AND', mode: '(zpg)', desc: 'AND with accumulator' },
    0x34: { mnemonic: 'BIT', mode: 'zpg,X', desc: 'Test bits' },
    0x35: { mnemonic: 'AND', mode: 'zpg,X', desc: 'AND with accumulator' },
    0x36: { mnemonic: 'ROL', mode: 'zpg,X', desc: 'Rotate left' },
    0x37: { mnemonic: 'RMB3', mode: 'zpg', desc: 'Reset memory bit 3' },
    0x38: { mnemonic: 'SEC', mode: 'impl', desc: 'Set carry flag' },
    0x39: { mnemonic: 'AND', mode: 'abs,Y', desc: 'AND with accumulator' },
    0x3A: { mnemonic: 'DEC', mode: 'A', desc: 'Decrement accumulator' },
    0x3C: { mnemonic: 'BIT', mode: 'abs,X', desc: 'Test bits' },
    0x3D: { mnemonic: 'AND', mode: 'abs,X', desc: 'AND with accumulator' },
    0x3E: { mnemonic: 'ROL', mode: 'abs,X', desc: 'Rotate left' },
    0x3F: { mnemonic: 'BBR3', mode: 'rel', desc: 'Branch on bit reset 3' },
    
    // Row 4
    0x40: { mnemonic: 'RTI', mode: 'impl', desc: 'Return from interrupt' },
    0x41: { mnemonic: 'EOR', mode: 'X,ind', desc: 'XOR with accumulator' },
    0x45: { mnemonic: 'EOR', mode: 'zpg', desc: 'XOR with accumulator' },
    0x46: { mnemonic: 'LSR', mode: 'zpg', desc: 'Logical shift right' },
    0x47: { mnemonic: 'RMB4', mode: 'zpg', desc: 'Reset memory bit 4' },
    0x48: { mnemonic: 'PHA', mode: 'impl', desc: 'Push accumulator' },
    0x49: { mnemonic: 'EOR', mode: '#', desc: 'XOR with accumulator' },
    0x4A: { mnemonic: 'LSR', mode: 'A', desc: 'Logical shift right' },
    0x4C: { mnemonic: 'JMP', mode: 'abs', desc: 'Jump' },
    0x4D: { mnemonic: 'EOR', mode: 'abs', desc: 'XOR with accumulator' },
    0x4E: { mnemonic: 'LSR', mode: 'abs', desc: 'Logical shift right' },
    0x4F: { mnemonic: 'BBR4', mode: 'rel', desc: 'Branch on bit reset 4' },
    
    // Row 5
    0x50: { mnemonic: 'BVC', mode: 'rel', desc: 'Branch on overflow clear' },
    0x51: { mnemonic: 'EOR', mode: 'ind,Y', desc: 'XOR with accumulator' },
    0x52: { mnemonic: 'EOR', mode: '(zpg)', desc: 'XOR with accumulator' },
    0x55: { mnemonic: 'EOR', mode: 'zpg,X', desc: 'XOR with accumulator' },
    0x56: { mnemonic: 'LSR', mode: 'zpg,X', desc: 'Logical shift right' },
    0x57: { mnemonic: 'RMB5', mode: 'zpg', desc: 'Reset memory bit 5' },
    0x58: { mnemonic: 'CLI', mode: 'impl', desc: 'Clear interrupt disable' },
    0x59: { mnemonic: 'EOR', mode: 'abs,Y', desc: 'XOR with accumulator' },
    0x5A: { mnemonic: 'PHY', mode: 'impl', desc: 'Push Y register' },
    0x5D: { mnemonic: 'EOR', mode: 'abs,X', desc: 'XOR with accumulator' },
    0x5E: { mnemonic: 'LSR', mode: 'abs,X', desc: 'Logical shift right' },
    0x5F: { mnemonic: 'BBR5', mode: 'rel', desc: 'Branch on bit reset 5' },
    
    // Row 6
    0x60: { mnemonic: 'RTS', mode: 'impl', desc: 'Return from subroutine' },
    0x61: { mnemonic: 'ADC', mode: 'X,ind', desc: 'Add with carry' },
    0x64: { mnemonic: 'STZ', mode: 'zpg', desc: 'Store zero' },
    0x65: { mnemonic: 'ADC', mode: 'zpg', desc: 'Add with carry' },
    0x66: { mnemonic: 'ROR', mode: 'zpg', desc: 'Rotate right' },
    0x67: { mnemonic: 'RMB6', mode: 'zpg', desc: 'Reset memory bit 6' },
    0x68: { mnemonic: 'PLA', mode: 'impl', desc: 'Pull accumulator' },
    0x69: { mnemonic: 'ADC', mode: '#', desc: 'Add with carry' },
    0x6A: { mnemonic: 'ROR', mode: 'A', desc: 'Rotate right' },
    0x6C: { mnemonic: 'JMP', mode: 'ind', desc: 'Jump indirect' },
    0x6D: { mnemonic: 'ADC', mode: 'abs', desc: 'Add with carry' },
    0x6E: { mnemonic: 'ROR', mode: 'abs', desc: 'Rotate right' },
    0x6F: { mnemonic: 'BBR6', mode: 'rel', desc: 'Branch on bit reset 6' },
    
    // Row 7
    0x70: { mnemonic: 'BVS', mode: 'rel', desc: 'Branch on overflow set' },
    0x71: { mnemonic: 'ADC', mode: 'ind,Y', desc: 'Add with carry' },
    0x72: { mnemonic: 'ADC', mode: '(zpg)', desc: 'Add with carry' },
    0x74: { mnemonic: 'STZ', mode: 'zpg,X', desc: 'Store zero' },
    0x75: { mnemonic: 'ADC', mode: 'zpg,X', desc: 'Add with carry' },
    0x76: { mnemonic: 'ROR', mode: 'zpg,X', desc: 'Rotate right' },
    0x77: { mnemonic: 'RMB7', mode: 'zpg', desc: 'Reset memory bit 7' },
    0x78: { mnemonic: 'SEI', mode: 'impl', desc: 'Set interrupt disable' },
    0x79: { mnemonic: 'ADC', mode: 'abs,Y', desc: 'Add with carry' },
    0x7A: { mnemonic: 'PLY', mode: 'impl', desc: 'Pull Y register' },
    0x7C: { mnemonic: 'JMP', mode: '(abs,X)', desc: 'Jump indexed indirect' },
    0x7D: { mnemonic: 'ADC', mode: 'abs,X', desc: 'Add with carry' },
    0x7E: { mnemonic: 'ROR', mode: 'abs,X', desc: 'Rotate right' },
    0x7F: { mnemonic: 'BBR7', mode: 'rel', desc: 'Branch on bit reset 7' },
    
    // Row 8
    0x80: { mnemonic: 'BRA', mode: 'rel', desc: 'Branch always' },
    0x81: { mnemonic: 'STA', mode: 'X,ind', desc: 'Store accumulator' },
    0x84: { mnemonic: 'STY', mode: 'zpg', desc: 'Store Y register' },
    0x85: { mnemonic: 'STA', mode: 'zpg', desc: 'Store accumulator' },
    0x86: { mnemonic: 'STX', mode: 'zpg', desc: 'Store X register' },
    0x87: { mnemonic: 'SMB0', mode: 'zpg', desc: 'Set memory bit 0' },
    0x88: { mnemonic: 'DEY', mode: 'impl', desc: 'Decrement Y register' },
    0x89: { mnemonic: 'BIT', mode: '#', desc: 'Test bits immediate' },
    0x8A: { mnemonic: 'TXA', mode: 'impl', desc: 'Transfer X to A' },
    0x8C: { mnemonic: 'STY', mode: 'abs', desc: 'Store Y register' },
    0x8D: { mnemonic: 'STA', mode: 'abs', desc: 'Store accumulator' },
    0x8E: { mnemonic: 'STX', mode: 'abs', desc: 'Store X register' },
    0x8F: { mnemonic: 'BBS0', mode: 'rel', desc: 'Branch on bit set 0' },
    
    // Row 9
    0x90: { mnemonic: 'BCC', mode: 'rel', desc: 'Branch on carry clear' },
    0x91: { mnemonic: 'STA', mode: 'ind,Y', desc: 'Store accumulator' },
    0x92: { mnemonic: 'STA', mode: '(zpg)', desc: 'Store accumulator' },
    0x94: { mnemonic: 'STY', mode: 'zpg,X', desc: 'Store Y register' },
    0x95: { mnemonic: 'STA', mode: 'zpg,X', desc: 'Store accumulator' },
    0x96: { mnemonic: 'STX', mode: 'zpg,Y', desc: 'Store X register' },
    0x97: { mnemonic: 'SMB1', mode: 'zpg', desc: 'Set memory bit 1' },
    0x98: { mnemonic: 'TYA', mode: 'impl', desc: 'Transfer Y to A' },
    0x99: { mnemonic: 'STA', mode: 'abs,Y', desc: 'Store accumulator' },
    0x9A: { mnemonic: 'TXS', mode: 'impl', desc: 'Transfer X to stack ptr' },
    0x9C: { mnemonic: 'STZ', mode: 'abs', desc: 'Store zero' },
    0x9D: { mnemonic: 'STA', mode: 'abs,X', desc: 'Store accumulator' },
    0x9E: { mnemonic: 'STZ', mode: 'abs,X', desc: 'Store zero' },
    0x9F: { mnemonic: 'BBS1', mode: 'rel', desc: 'Branch on bit set 1' },
    
    // Row A
    0xA0: { mnemonic: 'LDY', mode: '#', desc: 'Load Y register' },
    0xA1: { mnemonic: 'LDA', mode: 'X,ind', desc: 'Load accumulator' },
    0xA2: { mnemonic: 'LDX', mode: '#', desc: 'Load X register' },
    0xA4: { mnemonic: 'LDY', mode: 'zpg', desc: 'Load Y register' },
    0xA5: { mnemonic: 'LDA', mode: 'zpg', desc: 'Load accumulator' },
    0xA6: { mnemonic: 'LDX', mode: 'zpg', desc: 'Load X register' },
    0xA7: { mnemonic: 'SMB2', mode: 'zpg', desc: 'Set memory bit 2' },
    0xA8: { mnemonic: 'TAY', mode: 'impl', desc: 'Transfer A to Y' },
    0xA9: { mnemonic: 'LDA', mode: '#', desc: 'Load accumulator' },
    0xAA: { mnemonic: 'TAX', mode: 'impl', desc: 'Transfer A to X' },
    0xAC: { mnemonic: 'LDY', mode: 'abs', desc: 'Load Y register' },
    0xAD: { mnemonic: 'LDA', mode: 'abs', desc: 'Load accumulator' },
    0xAE: { mnemonic: 'LDX', mode: 'abs', desc: 'Load X register' },
    0xAF: { mnemonic: 'BBS2', mode: 'rel', desc: 'Branch on bit set 2' },
    
    // Row B
    0xB0: { mnemonic: 'BCS', mode: 'rel', desc: 'Branch on carry set' },
    0xB1: { mnemonic: 'LDA', mode: 'ind,Y', desc: 'Load accumulator' },
    0xB2: { mnemonic: 'LDA', mode: '(zpg)', desc: 'Load accumulator' },
    0xB4: { mnemonic: 'LDY', mode: 'zpg,X', desc: 'Load Y register' },
    0xB5: { mnemonic: 'LDA', mode: 'zpg,X', desc: 'Load accumulator' },
    0xB6: { mnemonic: 'LDX', mode: 'zpg,Y', desc: 'Load X register' },
    0xB7: { mnemonic: 'SMB3', mode: 'zpg', desc: 'Set memory bit 3' },
    0xB8: { mnemonic: 'CLV', mode: 'impl', desc: 'Clear overflow flag' },
    0xB9: { mnemonic: 'LDA', mode: 'abs,Y', desc: 'Load accumulator' },
    0xBA: { mnemonic: 'TSX', mode: 'impl', desc: 'Transfer stack ptr to X' },
    0xBC: { mnemonic: 'LDY', mode: 'abs,X', desc: 'Load Y register' },
    0xBD: { mnemonic: 'LDA', mode: 'abs,X', desc: 'Load accumulator' },
    0xBE: { mnemonic: 'LDX', mode: 'abs,Y', desc: 'Load X register' },
    0xBF: { mnemonic: 'BBS3', mode: 'rel', desc: 'Branch on bit set 3' },
    
    // Row C
    0xC0: { mnemonic: 'CPY', mode: '#', desc: 'Compare Y register' },
    0xC1: { mnemonic: 'CMP', mode: 'X,ind', desc: 'Compare accumulator' },
    0xC4: { mnemonic: 'CPY', mode: 'zpg', desc: 'Compare Y register' },
    0xC5: { mnemonic: 'CMP', mode: 'zpg', desc: 'Compare accumulator' },
    0xC6: { mnemonic: 'DEC', mode: 'zpg', desc: 'Decrement memory' },
    0xC7: { mnemonic: 'SMB4', mode: 'zpg', desc: 'Set memory bit 4' },
    0xC8: { mnemonic: 'INY', mode: 'impl', desc: 'Increment Y register' },
    0xC9: { mnemonic: 'CMP', mode: '#', desc: 'Compare accumulator' },
    0xCA: { mnemonic: 'DEX', mode: 'impl', desc: 'Decrement X register' },
    0xCB: { mnemonic: 'WAI', mode: 'impl', desc: 'Wait for interrupt' },
    0xCC: { mnemonic: 'CPY', mode: 'abs', desc: 'Compare Y register' },
    0xCD: { mnemonic: 'CMP', mode: 'abs', desc: 'Compare accumulator' },
    0xCE: { mnemonic: 'DEC', mode: 'abs', desc: 'Decrement memory' },
    0xCF: { mnemonic: 'BBS4', mode: 'rel', desc: 'Branch on bit set 4' },
    
    // Row D
    0xD0: { mnemonic: 'BNE', mode: 'rel', desc: 'Branch on not equal' },
    0xD1: { mnemonic: 'CMP', mode: 'ind,Y', desc: 'Compare accumulator' },
    0xD2: { mnemonic: 'CMP', mode: '(zpg)', desc: 'Compare accumulator' },
    0xD5: { mnemonic: 'CMP', mode: 'zpg,X', desc: 'Compare accumulator' },
    0xD6: { mnemonic: 'DEC', mode: 'zpg,X', desc: 'Decrement memory' },
    0xD7: { mnemonic: 'SMB5', mode: 'zpg', desc: 'Set memory bit 5' },
    0xD8: { mnemonic: 'CLD', mode: 'impl', desc: 'Clear decimal mode' },
    0xD9: { mnemonic: 'CMP', mode: 'abs,Y', desc: 'Compare accumulator' },
    0xDA: { mnemonic: 'PHX', mode: 'impl', desc: 'Push X register' },
    0xDB: { mnemonic: 'STP', mode: 'impl', desc: 'Stop processor' },
    0xDD: { mnemonic: 'CMP', mode: 'abs,X', desc: 'Compare accumulator' },
    0xDE: { mnemonic: 'DEC', mode: 'abs,X', desc: 'Decrement memory' },
    0xDF: { mnemonic: 'BBS5', mode: 'rel', desc: 'Branch on bit set 5' },
    
    // Row E
    0xE0: { mnemonic: 'CPX', mode: '#', desc: 'Compare X register' },
    0xE1: { mnemonic: 'SBC', mode: 'X,ind', desc: 'Subtract with carry' },
    0xE4: { mnemonic: 'CPX', mode: 'zpg', desc: 'Compare X register' },
    0xE5: { mnemonic: 'SBC', mode: 'zpg', desc: 'Subtract with carry' },
    0xE6: { mnemonic: 'INC', mode: 'zpg', desc: 'Increment memory' },
    0xE7: { mnemonic: 'SMB6', mode: 'zpg', desc: 'Set memory bit 6' },
    0xE8: { mnemonic: 'INX', mode: 'impl', desc: 'Increment X register' },
    0xE9: { mnemonic: 'SBC', mode: '#', desc: 'Subtract with carry' },
    0xEA: { mnemonic: 'NOP', mode: 'impl', desc: 'No operation' },
    0xEC: { mnemonic: 'CPX', mode: 'abs', desc: 'Compare X register' },
    0xED: { mnemonic: 'SBC', mode: 'abs', desc: 'Subtract with carry' },
    0xEE: { mnemonic: 'INC', mode: 'abs', desc: 'Increment memory' },
    0xEF: { mnemonic: 'BBS6', mode: 'rel', desc: 'Branch on bit set 6' },
    
    // Row F
    0xF0: { mnemonic: 'BEQ', mode: 'rel', desc: 'Branch on equal' },
    0xF1: { mnemonic: 'SBC', mode: 'ind,Y', desc: 'Subtract with carry' },
    0xF2: { mnemonic: 'SBC', mode: '(zpg)', desc: 'Subtract with carry' },
    0xF5: { mnemonic: 'SBC', mode: 'zpg,X', desc: 'Subtract with carry' },
    0xF6: { mnemonic: 'INC', mode: 'zpg,X', desc: 'Increment memory' },
    0xF7: { mnemonic: 'SMB7', mode: 'zpg', desc: 'Set memory bit 7' },
    0xF8: { mnemonic: 'SED', mode: 'impl', desc: 'Set decimal mode' },
    0xF9: { mnemonic: 'SBC', mode: 'abs,Y', desc: 'Subtract with carry' },
    0xFA: { mnemonic: 'PLX', mode: 'impl', desc: 'Pull X register' },
    0xFD: { mnemonic: 'SBC', mode: 'abs,X', desc: 'Subtract with carry' },
    0xFE: { mnemonic: 'INC', mode: 'abs,X', desc: 'Increment memory' },
    0xFF: { mnemonic: 'BBS7', mode: 'rel', desc: 'Branch on bit set 7' },
};

class OpcodeReference {
    constructor() {
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        const opcodeBtn = document.getElementById('opcodeRefBtn');
        const closeBtn = document.getElementById('closeOpcodeDialog');
        const closeBtn2 = document.getElementById('closeOpcodeDialogBtn');
        const dialog = document.getElementById('opcodeDialog');

        console.log('OpcodeReference: Initializing event listeners', { 
            opcodeBtn: !!opcodeBtn, 
            closeBtn: !!closeBtn, 
            closeBtn2: !!closeBtn2, 
            dialog: !!dialog 
        });

        if (opcodeBtn) {
            opcodeBtn.addEventListener('click', () => {
                console.log('OpcodeReference: Button clicked');
                this.showOpcodeReference();
            });
        }

        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                console.log('OpcodeReference: Close X clicked');
                dialog.close();
            });
        }

        if (closeBtn2) {
            closeBtn2.addEventListener('click', () => {
                console.log('OpcodeReference: Close button clicked');
                dialog.close();
            });
        }
    }

    showOpcodeReference() {
        console.log('OpcodeReference: showOpcodeReference called');
        const dialog = document.getElementById('opcodeDialog');
        const grid = document.getElementById('opcodeGrid');

        console.log('OpcodeReference: Elements found', { 
            dialog: !!dialog, 
            grid: !!grid,
            hasChildren: grid ? grid.hasChildNodes() : 'N/A',
            childCount: grid ? grid.childNodes.length : 0,
            innerHTML: grid ? grid.innerHTML.substring(0, 100) : 'N/A'
        });

        // Always rebuild if grid has fewer than expected cells (17 header + 16*17 = 289)
        if (!grid.dataset.built || grid.childNodes.length < 289) {
            console.log('OpcodeReference: Building opcode table');
            this.buildOpcodeTable(grid);
            grid.dataset.built = 'true';
        } else {
            console.log('OpcodeReference: Table already built with', grid.childNodes.length, 'cells');
        }

        console.log('OpcodeReference: Showing modal');
        dialog.showModal();
    }

    buildOpcodeTable(grid) {
        console.log('OpcodeReference: buildOpcodeTable called');
        // Clear grid
        grid.innerHTML = '';
        grid.className = 'opcode-grid';

        // Header row
        grid.appendChild(this.createHeaderCell('HI\\LO'));
        for (let col = 0; col < 16; col++) {
            grid.appendChild(this.createHeaderCell(`-${col.toString(16).toUpperCase()}`));
        }

        // Data rows
        for (let row = 0; row < 16; row++) {
            // Row label
            grid.appendChild(this.createRowLabel(`${row.toString(16).toUpperCase()}-`));

            // Opcodes
            for (let col = 0; col < 16; col++) {
                const opcode = (row << 4) | col;
                const cell = this.createOpcodeCell(opcode);
                grid.appendChild(cell);
            }
        }
        
        console.log('OpcodeReference: Table built with', grid.childNodes.length, 'cells');
    }

    createHeaderCell(text) {
        const cell = document.createElement('div');
        cell.className = 'opcode-header';
        cell.textContent = text;
        return cell;
    }

    createRowLabel(text) {
        const cell = document.createElement('div');
        cell.className = 'opcode-row-label';
        cell.textContent = text;
        return cell;
    }

    createOpcodeCell(opcode) {
        const cell = document.createElement('div');
        const data = OPCODES_65C02[opcode];

        if (data) {
            cell.className = 'opcode-cell';
            
            // Display mnemonic and mode
            const display = data.mode === 'impl' || data.mode === 'A' 
                ? data.mnemonic 
                : `${data.mnemonic} ${data.mode}`;
            
            cell.textContent = display;
            cell.dataset.opcode = opcode.toString(16).toUpperCase().padStart(2, '0');
            cell.dataset.mnemonic = data.mnemonic;
            cell.dataset.mode = data.mode;
            cell.dataset.desc = data.desc;

            // Add hover event
            cell.addEventListener('mouseenter', (e) => this.showTooltip(e, opcode, data));
            cell.addEventListener('mouseleave', () => this.hideTooltip());
            
        } else {
            cell.className = 'opcode-cell empty';
            cell.textContent = '—';
        }

        return cell;
    }

    showTooltip(event, opcode, data) {
        const tooltip = document.getElementById('opcodeTooltip');
        const cell = event.target;
        const grid = document.getElementById('opcodeGrid');
        
        const cellRect = cell.getBoundingClientRect();
        const gridRect = grid.getBoundingClientRect();

        // Update tooltip content
        tooltip.querySelector('.tooltip-hex').textContent = 
            opcode.toString(16).toUpperCase().padStart(2, '0');
        tooltip.querySelector('.tooltip-mnemonic').textContent = data.mnemonic;
        tooltip.querySelector('.tooltip-description').textContent = data.desc;
        tooltip.querySelector('.tooltip-mode').textContent = 
            `Addressing mode: ${data.mode}`;

        // Show tooltip to measure it
        tooltip.style.display = 'block';
        tooltip.style.visibility = 'hidden';

        // Wait for next frame to get accurate measurements
        requestAnimationFrame(() => {
            const tooltipRect = tooltip.getBoundingClientRect();
            
            // Calculate position relative to grid
            let left = cellRect.left - gridRect.left + (cellRect.width / 2) - (tooltipRect.width / 2);
            let top = cellRect.bottom - gridRect.top + 5;
            
            // Check if tooltip goes off the right edge of grid
            const gridWidth = gridRect.width;
            if (left + tooltipRect.width > gridWidth - 10) {
                left = gridWidth - tooltipRect.width - 10;
            }
            
            // Check if tooltip goes off the left edge
            if (left < 10) {
                left = 10;
            }
            
            // Check if tooltip goes off the bottom (would need scrolling)
            const gridHeight = grid.scrollHeight;
            if (top + tooltipRect.height > gridHeight - 10) {
                // Position above the cell instead
                top = cellRect.top - gridRect.top - tooltipRect.height - 5;
            }
            
            tooltip.style.left = left + 'px';
            tooltip.style.top = top + 'px';
            tooltip.style.visibility = 'visible';
        });
    }

    hideTooltip() {
        const tooltip = document.getElementById('opcodeTooltip');
        tooltip.style.display = 'none';
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new OpcodeReference();
    });
} else {
    new OpcodeReference();
}
