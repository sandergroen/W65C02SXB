/**
 * 65C02 Disassembler for W65C02SXB Web IDE
 * Decodes binary data into assembly instructions
 */

'use strict';

// Addressing mode info: name template, operand size, formatting function
const ADDR_MODE_INFO = {
    'imp':      { size: 0, format: () => '' },
    'acc':      { size: 0, format: () => 'A' },
    'imm':      { size: 1, format: (b) => `#$${hex8(b[0])}` },
    'zp':       { size: 1, format: (b) => `$${hex8(b[0])}` },
    'zp,X':     { size: 1, format: (b) => `$${hex8(b[0])},X` },
    'zp,Y':     { size: 1, format: (b) => `$${hex8(b[0])},Y` },
    '(zp)':     { size: 1, format: (b) => `($${hex8(b[0])})` },
    '(zp,X)':   { size: 1, format: (b) => `($${hex8(b[0])},X)` },
    '(zp),Y':   { size: 1, format: (b) => `($${hex8(b[0])}),Y` },
    'abs':      { size: 2, format: (b) => `$${hex16(b[0] | (b[1] << 8))}` },
    'abs,X':    { size: 2, format: (b) => `$${hex16(b[0] | (b[1] << 8))},X` },
    'abs,Y':    { size: 2, format: (b) => `$${hex16(b[0] | (b[1] << 8))},Y` },
    '(abs)':    { size: 2, format: (b) => `($${hex16(b[0] | (b[1] << 8))})` },
    '(abs,X)':  { size: 2, format: (b) => `($${hex16(b[0] | (b[1] << 8))},X)` },
    'rel':      { size: 1, format: (b, addr) => {
        // Calculate branch target: PC + 2 + signed offset
        const offset = b[0] < 128 ? b[0] : b[0] - 256;
        const target = (addr + 2 + offset) & 0xFFFF;
        return `$${hex16(target)}`;
    }},
    'zp,rel':   { size: 2, format: (b, addr) => {
        // BBR/BBS: zeropage, relative
        const offset = b[1] < 128 ? b[1] : b[1] - 256;
        const target = (addr + 3 + offset) & 0xFFFF;
        return `$${hex8(b[0])},$${hex16(target)}`;
    }}
};

// Build opcode lookup table from the instruction set
// Maps opcode byte -> { mnemonic, mode, size }
const OPCODE_TABLE = buildOpcodeTable();

function buildOpcodeTable() {
    const table = new Array(256).fill(null);
    
    // Complete 65C02 instruction set (same as assembler.js)
    const instructions = {
        // ADC - Add with Carry
        ADC: [
            { opcode: 0x69, mode: 'imm' }, { opcode: 0x65, mode: 'zp' },
            { opcode: 0x75, mode: 'zp,X' }, { opcode: 0x72, mode: '(zp)' },
            { opcode: 0x61, mode: '(zp,X)' }, { opcode: 0x71, mode: '(zp),Y' },
            { opcode: 0x6D, mode: 'abs' }, { opcode: 0x7D, mode: 'abs,X' },
            { opcode: 0x79, mode: 'abs,Y' }
        ],
        // AND - Logical AND
        AND: [
            { opcode: 0x29, mode: 'imm' }, { opcode: 0x25, mode: 'zp' },
            { opcode: 0x35, mode: 'zp,X' }, { opcode: 0x32, mode: '(zp)' },
            { opcode: 0x21, mode: '(zp,X)' }, { opcode: 0x31, mode: '(zp),Y' },
            { opcode: 0x2D, mode: 'abs' }, { opcode: 0x3D, mode: 'abs,X' },
            { opcode: 0x39, mode: 'abs,Y' }
        ],
        // ASL - Arithmetic Shift Left
        ASL: [
            { opcode: 0x0A, mode: 'acc' }, { opcode: 0x06, mode: 'zp' },
            { opcode: 0x16, mode: 'zp,X' }, { opcode: 0x0E, mode: 'abs' },
            { opcode: 0x1E, mode: 'abs,X' }
        ],
        // BBR - Branch on Bit Reset (WDC/Rockwell)
        BBR0: [{ opcode: 0x0F, mode: 'zp,rel' }],
        BBR1: [{ opcode: 0x1F, mode: 'zp,rel' }],
        BBR2: [{ opcode: 0x2F, mode: 'zp,rel' }],
        BBR3: [{ opcode: 0x3F, mode: 'zp,rel' }],
        BBR4: [{ opcode: 0x4F, mode: 'zp,rel' }],
        BBR5: [{ opcode: 0x5F, mode: 'zp,rel' }],
        BBR6: [{ opcode: 0x6F, mode: 'zp,rel' }],
        BBR7: [{ opcode: 0x7F, mode: 'zp,rel' }],
        // BBS - Branch on Bit Set (WDC/Rockwell)
        BBS0: [{ opcode: 0x8F, mode: 'zp,rel' }],
        BBS1: [{ opcode: 0x9F, mode: 'zp,rel' }],
        BBS2: [{ opcode: 0xAF, mode: 'zp,rel' }],
        BBS3: [{ opcode: 0xBF, mode: 'zp,rel' }],
        BBS4: [{ opcode: 0xCF, mode: 'zp,rel' }],
        BBS5: [{ opcode: 0xDF, mode: 'zp,rel' }],
        BBS6: [{ opcode: 0xEF, mode: 'zp,rel' }],
        BBS7: [{ opcode: 0xFF, mode: 'zp,rel' }],
        // BIT - Bit Test
        BIT: [
            { opcode: 0x89, mode: 'imm' }, { opcode: 0x24, mode: 'zp' },
            { opcode: 0x34, mode: 'zp,X' }, { opcode: 0x2C, mode: 'abs' },
            { opcode: 0x3C, mode: 'abs,X' }
        ],
        // Branch instructions
        BRA: [{ opcode: 0x80, mode: 'rel' }],
        BPL: [{ opcode: 0x10, mode: 'rel' }],
        BMI: [{ opcode: 0x30, mode: 'rel' }],
        BVC: [{ opcode: 0x50, mode: 'rel' }],
        BVS: [{ opcode: 0x70, mode: 'rel' }],
        BCC: [{ opcode: 0x90, mode: 'rel' }],
        BCS: [{ opcode: 0xB0, mode: 'rel' }],
        BNE: [{ opcode: 0xD0, mode: 'rel' }],
        BEQ: [{ opcode: 0xF0, mode: 'rel' }],
        // BRK - Break
        BRK: [{ opcode: 0x00, mode: 'imp' }],
        // CMP - Compare Accumulator
        CMP: [
            { opcode: 0xC9, mode: 'imm' }, { opcode: 0xC5, mode: 'zp' },
            { opcode: 0xD5, mode: 'zp,X' }, { opcode: 0xD2, mode: '(zp)' },
            { opcode: 0xC1, mode: '(zp,X)' }, { opcode: 0xD1, mode: '(zp),Y' },
            { opcode: 0xCD, mode: 'abs' }, { opcode: 0xDD, mode: 'abs,X' },
            { opcode: 0xD9, mode: 'abs,Y' }
        ],
        // CPX - Compare X Register
        CPX: [
            { opcode: 0xE0, mode: 'imm' }, { opcode: 0xE4, mode: 'zp' },
            { opcode: 0xEC, mode: 'abs' }
        ],
        // CPY - Compare Y Register
        CPY: [
            { opcode: 0xC0, mode: 'imm' }, { opcode: 0xC4, mode: 'zp' },
            { opcode: 0xCC, mode: 'abs' }
        ],
        // DEC - Decrement
        DEC: [
            { opcode: 0x3A, mode: 'acc' }, { opcode: 0xC6, mode: 'zp' },
            { opcode: 0xD6, mode: 'zp,X' }, { opcode: 0xCE, mode: 'abs' },
            { opcode: 0xDE, mode: 'abs,X' }
        ],
        // DEX, DEY
        DEX: [{ opcode: 0xCA, mode: 'imp' }],
        DEY: [{ opcode: 0x88, mode: 'imp' }],
        // EOR - Exclusive OR
        EOR: [
            { opcode: 0x49, mode: 'imm' }, { opcode: 0x45, mode: 'zp' },
            { opcode: 0x55, mode: 'zp,X' }, { opcode: 0x52, mode: '(zp)' },
            { opcode: 0x41, mode: '(zp,X)' }, { opcode: 0x51, mode: '(zp),Y' },
            { opcode: 0x4D, mode: 'abs' }, { opcode: 0x5D, mode: 'abs,X' },
            { opcode: 0x59, mode: 'abs,Y' }
        ],
        // INC - Increment
        INC: [
            { opcode: 0x1A, mode: 'acc' }, { opcode: 0xE6, mode: 'zp' },
            { opcode: 0xF6, mode: 'zp,X' }, { opcode: 0xEE, mode: 'abs' },
            { opcode: 0xFE, mode: 'abs,X' }
        ],
        // INX, INY
        INX: [{ opcode: 0xE8, mode: 'imp' }],
        INY: [{ opcode: 0xC8, mode: 'imp' }],
        // JMP - Jump
        JMP: [
            { opcode: 0x4C, mode: 'abs' }, { opcode: 0x6C, mode: '(abs)' },
            { opcode: 0x7C, mode: '(abs,X)' }
        ],
        // JSR - Jump to Subroutine
        JSR: [{ opcode: 0x20, mode: 'abs' }],
        // LDA - Load Accumulator
        LDA: [
            { opcode: 0xA9, mode: 'imm' }, { opcode: 0xA5, mode: 'zp' },
            { opcode: 0xB5, mode: 'zp,X' }, { opcode: 0xB2, mode: '(zp)' },
            { opcode: 0xA1, mode: '(zp,X)' }, { opcode: 0xB1, mode: '(zp),Y' },
            { opcode: 0xAD, mode: 'abs' }, { opcode: 0xBD, mode: 'abs,X' },
            { opcode: 0xB9, mode: 'abs,Y' }
        ],
        // LDX - Load X Register
        LDX: [
            { opcode: 0xA2, mode: 'imm' }, { opcode: 0xA6, mode: 'zp' },
            { opcode: 0xB6, mode: 'zp,Y' }, { opcode: 0xAE, mode: 'abs' },
            { opcode: 0xBE, mode: 'abs,Y' }
        ],
        // LDY - Load Y Register
        LDY: [
            { opcode: 0xA0, mode: 'imm' }, { opcode: 0xA4, mode: 'zp' },
            { opcode: 0xB4, mode: 'zp,X' }, { opcode: 0xAC, mode: 'abs' },
            { opcode: 0xBC, mode: 'abs,X' }
        ],
        // LSR - Logical Shift Right
        LSR: [
            { opcode: 0x4A, mode: 'acc' }, { opcode: 0x46, mode: 'zp' },
            { opcode: 0x56, mode: 'zp,X' }, { opcode: 0x4E, mode: 'abs' },
            { opcode: 0x5E, mode: 'abs,X' }
        ],
        // NOP - No Operation
        NOP: [{ opcode: 0xEA, mode: 'imp' }],
        // ORA - Logical OR
        ORA: [
            { opcode: 0x09, mode: 'imm' }, { opcode: 0x05, mode: 'zp' },
            { opcode: 0x15, mode: 'zp,X' }, { opcode: 0x12, mode: '(zp)' },
            { opcode: 0x01, mode: '(zp,X)' }, { opcode: 0x11, mode: '(zp),Y' },
            { opcode: 0x0D, mode: 'abs' }, { opcode: 0x1D, mode: 'abs,X' },
            { opcode: 0x19, mode: 'abs,Y' }
        ],
        // Stack operations
        PHA: [{ opcode: 0x48, mode: 'imp' }],
        PHP: [{ opcode: 0x08, mode: 'imp' }],
        PHX: [{ opcode: 0xDA, mode: 'imp' }],
        PHY: [{ opcode: 0x5A, mode: 'imp' }],
        PLA: [{ opcode: 0x68, mode: 'imp' }],
        PLP: [{ opcode: 0x28, mode: 'imp' }],
        PLX: [{ opcode: 0xFA, mode: 'imp' }],
        PLY: [{ opcode: 0x7A, mode: 'imp' }],
        // RMB - Reset Memory Bit (WDC/Rockwell)
        RMB0: [{ opcode: 0x07, mode: 'zp' }],
        RMB1: [{ opcode: 0x17, mode: 'zp' }],
        RMB2: [{ opcode: 0x27, mode: 'zp' }],
        RMB3: [{ opcode: 0x37, mode: 'zp' }],
        RMB4: [{ opcode: 0x47, mode: 'zp' }],
        RMB5: [{ opcode: 0x57, mode: 'zp' }],
        RMB6: [{ opcode: 0x67, mode: 'zp' }],
        RMB7: [{ opcode: 0x77, mode: 'zp' }],
        // ROL - Rotate Left
        ROL: [
            { opcode: 0x2A, mode: 'acc' }, { opcode: 0x26, mode: 'zp' },
            { opcode: 0x36, mode: 'zp,X' }, { opcode: 0x2E, mode: 'abs' },
            { opcode: 0x3E, mode: 'abs,X' }
        ],
        // ROR - Rotate Right
        ROR: [
            { opcode: 0x6A, mode: 'acc' }, { opcode: 0x66, mode: 'zp' },
            { opcode: 0x76, mode: 'zp,X' }, { opcode: 0x6E, mode: 'abs' },
            { opcode: 0x7E, mode: 'abs,X' }
        ],
        // RTI - Return from Interrupt
        RTI: [{ opcode: 0x40, mode: 'imp' }],
        // RTS - Return from Subroutine
        RTS: [{ opcode: 0x60, mode: 'imp' }],
        // SBC - Subtract with Carry
        SBC: [
            { opcode: 0xE9, mode: 'imm' }, { opcode: 0xE5, mode: 'zp' },
            { opcode: 0xF5, mode: 'zp,X' }, { opcode: 0xF2, mode: '(zp)' },
            { opcode: 0xE1, mode: '(zp,X)' }, { opcode: 0xF1, mode: '(zp),Y' },
            { opcode: 0xED, mode: 'abs' }, { opcode: 0xFD, mode: 'abs,X' },
            { opcode: 0xF9, mode: 'abs,Y' }
        ],
        // Flag operations
        SEC: [{ opcode: 0x38, mode: 'imp' }],
        SED: [{ opcode: 0xF8, mode: 'imp' }],
        SEI: [{ opcode: 0x78, mode: 'imp' }],
        CLC: [{ opcode: 0x18, mode: 'imp' }],
        CLD: [{ opcode: 0xD8, mode: 'imp' }],
        CLI: [{ opcode: 0x58, mode: 'imp' }],
        CLV: [{ opcode: 0xB8, mode: 'imp' }],
        // SMB - Set Memory Bit (WDC/Rockwell)
        SMB0: [{ opcode: 0x87, mode: 'zp' }],
        SMB1: [{ opcode: 0x97, mode: 'zp' }],
        SMB2: [{ opcode: 0xA7, mode: 'zp' }],
        SMB3: [{ opcode: 0xB7, mode: 'zp' }],
        SMB4: [{ opcode: 0xC7, mode: 'zp' }],
        SMB5: [{ opcode: 0xD7, mode: 'zp' }],
        SMB6: [{ opcode: 0xE7, mode: 'zp' }],
        SMB7: [{ opcode: 0xF7, mode: 'zp' }],
        // STA - Store Accumulator
        STA: [
            { opcode: 0x85, mode: 'zp' }, { opcode: 0x95, mode: 'zp,X' },
            { opcode: 0x92, mode: '(zp)' }, { opcode: 0x81, mode: '(zp,X)' },
            { opcode: 0x91, mode: '(zp),Y' }, { opcode: 0x8D, mode: 'abs' },
            { opcode: 0x9D, mode: 'abs,X' }, { opcode: 0x99, mode: 'abs,Y' }
        ],
        // STP - Stop Processor (WDC 65C02)
        STP: [{ opcode: 0xDB, mode: 'imp' }],
        // STX - Store X Register
        STX: [
            { opcode: 0x86, mode: 'zp' }, { opcode: 0x96, mode: 'zp,Y' },
            { opcode: 0x8E, mode: 'abs' }
        ],
        // STY - Store Y Register
        STY: [
            { opcode: 0x84, mode: 'zp' }, { opcode: 0x94, mode: 'zp,X' },
            { opcode: 0x8C, mode: 'abs' }
        ],
        // STZ - Store Zero
        STZ: [
            { opcode: 0x64, mode: 'zp' }, { opcode: 0x74, mode: 'zp,X' },
            { opcode: 0x9C, mode: 'abs' }, { opcode: 0x9E, mode: 'abs,X' }
        ],
        // Transfer instructions
        TAX: [{ opcode: 0xAA, mode: 'imp' }],
        TAY: [{ opcode: 0xA8, mode: 'imp' }],
        TSX: [{ opcode: 0xBA, mode: 'imp' }],
        TXA: [{ opcode: 0x8A, mode: 'imp' }],
        TXS: [{ opcode: 0x9A, mode: 'imp' }],
        TYA: [{ opcode: 0x98, mode: 'imp' }],
        // TRB - Test and Reset Bits
        TRB: [
            { opcode: 0x14, mode: 'zp' }, { opcode: 0x1C, mode: 'abs' }
        ],
        // TSB - Test and Set Bits
        TSB: [
            { opcode: 0x04, mode: 'zp' }, { opcode: 0x0C, mode: 'abs' }
        ],
        // WAI - Wait for Interrupt (WDC 65C02)
        WAI: [{ opcode: 0xCB, mode: 'imp' }]
    };
    
    // Build the table
    for (const [mnemonic, variants] of Object.entries(instructions)) {
        for (const variant of variants) {
            const modeInfo = ADDR_MODE_INFO[variant.mode];
            if (modeInfo) {
                table[variant.opcode] = {
                    mnemonic: mnemonic,
                    mode: variant.mode,
                    size: 1 + modeInfo.size  // opcode + operand bytes
                };
            }
        }
    }
    
    return table;
}

// Helper functions
function hex8(val) {
    return val.toString(16).toUpperCase().padStart(2, '0');
}

function hex16(val) {
    return val.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Disassemble a single instruction
 * @param {Uint8Array|Array} data - Binary data
 * @param {number} offset - Offset into data
 * @param {number} address - Memory address for this instruction
 * @returns {Object} { mnemonic, operand, bytes, size } or null if invalid
 */
function disassembleInstruction(data, offset, address) {
    if (offset >= data.length) {
        return null;
    }
    
    const opcode = data[offset];
    const info = OPCODE_TABLE[opcode];
    
    if (!info) {
        // Unknown opcode - show as .byte directive
        return {
            mnemonic: '.BYTE',
            operand: `$${hex8(opcode)}`,
            bytes: [opcode],
            size: 1,
            isData: true
        };
    }
    
    // Check if we have enough bytes for the operand
    if (offset + info.size > data.length) {
        // Not enough data - show what we have
        const available = data.length - offset;
        const bytes = [];
        for (let i = 0; i < available; i++) {
            bytes.push(data[offset + i]);
        }
        return {
            mnemonic: '.BYTE',
            operand: bytes.map(b => `$${hex8(b)}`).join(', '),
            bytes: bytes,
            size: available,
            isData: true
        };
    }
    
    // Get operand bytes
    const operandBytes = [];
    for (let i = 1; i < info.size; i++) {
        operandBytes.push(data[offset + i]);
    }
    
    // Format operand based on addressing mode
    const modeInfo = ADDR_MODE_INFO[info.mode];
    const operand = modeInfo.format(operandBytes, address);
    
    // Build bytes array
    const bytes = [opcode, ...operandBytes];
    
    return {
        mnemonic: info.mnemonic,
        operand: operand,
        bytes: bytes,
        size: info.size,
        mode: info.mode,
        isData: false
    };
}

/**
 * Disassemble a block of memory
 * @param {Uint8Array|Array} data - Binary data to disassemble
 * @param {number} startAddress - Starting memory address
 * @returns {Array} Array of { address, bytes, mnemonic, operand }
 */
function disassembleBlock(data, startAddress) {
    const instructions = [];
    let offset = 0;
    let address = startAddress;
    
    while (offset < data.length) {
        const instr = disassembleInstruction(data, offset, address);
        
        if (!instr) {
            break;
        }
        
        instructions.push({
            address: address,
            bytes: instr.bytes,
            mnemonic: instr.mnemonic,
            operand: instr.operand,
            size: instr.size,
            isData: instr.isData,
            mode: instr.mode
        });
        
        offset += instr.size;
        address += instr.size;
    }
    
    return instructions;
}

/**
 * Check if an opcode is a branch/jump instruction
 */
function isBranchOrJump(mnemonic) {
    return ['BRA', 'BPL', 'BMI', 'BVC', 'BVS', 'BCC', 'BCS', 'BNE', 'BEQ',
            'JMP', 'JSR', 'RTS', 'RTI', 'BRK',
            'BBR0', 'BBR1', 'BBR2', 'BBR3', 'BBR4', 'BBR5', 'BBR6', 'BBR7',
            'BBS0', 'BBS1', 'BBS2', 'BBS3', 'BBS4', 'BBS5', 'BBS6', 'BBS7'
           ].includes(mnemonic);
}

/**
 * Get the length (in bytes) of an instruction given its opcode
 * @param {number} opcode - The opcode byte
 * @returns {number} Length in bytes (1-3)
 */
function getInstructionLength(opcode) {
    const info = OPCODE_TABLE[opcode];
    if (!info) {
        return 1; // Unknown opcode, assume 1 byte
    }
    const modeInfo = ADDR_MODE_INFO[info.mode];
    return 1 + modeInfo.size; // opcode + operand bytes
}

/**
 * Check if an opcode is a load/store instruction
 */
function isLoadStore(mnemonic) {
    return ['LDA', 'LDX', 'LDY', 'STA', 'STX', 'STY', 'STZ'].includes(mnemonic);
}

// Make functions available globally
window.disassembleBlock = disassembleBlock;
window.disassembleInstruction = disassembleInstruction;
window.getInstructionLength = getInstructionLength;
window.isBranchOrJump = isBranchOrJump;
window.isLoadStore = isLoadStore;
window.hex8 = hex8;
window.hex16 = hex16;
