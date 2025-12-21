/**
 * 65C02 Assembler
 * Complete implementation of the 65C02 instruction set
 * Based on the reference at http://www.6502.org/tutorials/65c02opcodes.html
 */

'use strict';

// Addressing modes enumeration
const ADDRESSING_MODES = {
  IMPLIED: 'imp',
  ACCUMULATOR: 'acc',
  IMMEDIATE: 'imm',
  ZERO_PAGE: 'zp',
  ZERO_PAGE_X: 'zp,X',
  ZERO_PAGE_Y: 'zp,Y',
  ZERO_PAGE_INDIRECT: '(zp)',
  ZERO_PAGE_INDIRECT_X: '(zp,X)',
  ZERO_PAGE_INDIRECT_Y: '(zp),Y',
  ABSOLUTE: 'abs',
  ABSOLUTE_X: 'abs,X',
  ABSOLUTE_Y: 'abs,Y',
  ABSOLUTE_INDIRECT: '(abs)',
  ABSOLUTE_INDIRECT_X: '(abs,X)',
  RELATIVE: 'rel',
  ZP_RELATIVE: 'zp,rel'
};

// W65C02SXB Built-in Symbols (loaded with .include "w65c02sxb.inc")
const W65C02SXB_SYMBOLS = {
  // Configuration
  FOSC: 8000000,
  
  // Memory Map
  RAM_START: 0x0000,
  RAM_END: 0x7FFF,
  ROM_START: 0x8000,
  ROM_END: 0xFFFF,
  CPU_STATE: 0x7E00,
  
  // Peripheral Base Addresses
  ACIA1: 0x7F80,
  PIA1: 0x7FA0,
  VIA1: 0x7FC0,
  VIA2: 0x7FE0,
  
  // ACIA Register Offsets
  ACIA_DATA: 0x00,
  ACIA_SR: 0x01,
  ACIA_CMD: 0x02,
  ACIA_CR: 0x03,
  
  // ACIA1 Registers
  ACIA1_DATA: 0x7F80,
  ACIA1_SR: 0x7F81,
  ACIA1_CMD: 0x7F82,
  ACIA1_CR: 0x7F83,
  
  // PIA Register Offsets
  PIA_ORA: 0x00,
  PIA_DDRA: 0x00,
  PIA_CRA: 0x01,
  PIA_ORB: 0x02,
  PIA_DDRB: 0x02,
  PIA_CRB: 0x03,
  
  // PIA1 Registers
  PIA1_ORA: 0x7FA0,
  PIA1_DDRA: 0x7FA0,
  PIA1_CRA: 0x7FA1,
  PIA1_ORB: 0x7FA2,
  PIA1_DDRB: 0x7FA2,
  PIA1_CRB: 0x7FA3,
  
  // VIA Register Offsets
  VIA_IRB: 0x00,
  VIA_ORB: 0x00,
  VIA_ORA: 0x01,
  VIA_IRA: 0x01,
  VIA_DDRB: 0x02,
  VIA_DDRA: 0x03,
  VIA_T1CL: 0x04,
  VIA_T1CH: 0x05,
  VIA_T1LL: 0x06,
  VIA_T1LH: 0x07,
  VIA_T2CL: 0x08,
  VIA_T2CH: 0x09,
  VIA_SR: 0x0A,
  VIA_ACR: 0x0B,
  VIA_PCR: 0x0C,
  VIA_IFR: 0x0D,
  VIA_IER: 0x0E,
  VIA_ORAN: 0x0F,
  VIA_IRAN: 0x0F,
  
  // VIA1 Registers
  VIA1_IRB: 0x7FC0,
  VIA1_ORB: 0x7FC0,
  VIA1_ORA: 0x7FC1,
  VIA1_IRA: 0x7FC1,
  VIA1_DDRB: 0x7FC2,
  VIA1_DDRA: 0x7FC3,
  VIA1_T1CL: 0x7FC4,
  VIA1_T1CH: 0x7FC5,
  VIA1_T1LL: 0x7FC6,
  VIA1_T1LH: 0x7FC7,
  VIA1_T2CL: 0x7FC8,
  VIA1_T2CH: 0x7FC9,
  VIA1_SR: 0x7FCA,
  VIA1_ACR: 0x7FCB,
  VIA1_PCR: 0x7FCC,
  VIA1_IFR: 0x7FCD,
  VIA1_IER: 0x7FCE,
  VIA1_ORAN: 0x7FCF,
  VIA1_IRAN: 0x7FCF,
  
  // VIA2 Registers (USB Interface)
  VIA2_IRB: 0x7FE0,
  VIA2_ORB: 0x7FE0,
  VIA2_ORA: 0x7FE1,
  VIA2_IRA: 0x7FE1,
  VIA2_DDRB: 0x7FE2,
  VIA2_DDRA: 0x7FE3,
  VIA2_T1CL: 0x7FE4,
  VIA2_T1CH: 0x7FE5,
  VIA2_T1LL: 0x7FE6,
  VIA2_T1LH: 0x7FE7,
  VIA2_T2CL: 0x7FE8,
  VIA2_T2CH: 0x7FE9,
  VIA2_SR: 0x7FEA,
  VIA2_ACR: 0x7FEB,
  VIA2_PCR: 0x7FEC,
  VIA2_IFR: 0x7FED,
  VIA2_IER: 0x7FEE,
  VIA2_ORAN: 0x7FEF,
  VIA2_IRAN: 0x7FEF,
  
  // USB FIFO Control Signals
  USB_TXE: 0x01,
  USB_RXF: 0x02,
  USB_WR: 0x04,
  USB_RD: 0x08,
  
  // Processor Status Flags
  P_CARRY: 0x01,
  P_ZERO: 0x02,
  P_IRQ_DISABLE: 0x04,
  P_DECIMAL: 0x08,
  P_BREAK: 0x10,
  P_OVERFLOW: 0x40,
  P_NEGATIVE: 0x80,
  
  // ASCII Constants
  ASCII_NUL: 0x00,
  ASCII_BEL: 0x07,
  ASCII_BS: 0x08,
  ASCII_TAB: 0x09,
  ASCII_LF: 0x0A,
  ASCII_CR: 0x0D,
  ASCII_ESC: 0x1B,
  ASCII_SPACE: 0x20,
  ASCII_DEL: 0x7F
};

// Complete 65C02 instruction set with all addressing modes
const INSTRUCTION_SET = {
  // ADC - Add with Carry
  ADC: [
    { opcode: 0x69, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0x65, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x75, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x72, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0x61, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0x71, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0x6D, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x7D, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0x79, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // AND - Logical AND
  AND: [
    { opcode: 0x29, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0x25, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x35, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x32, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0x21, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0x31, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0x2D, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x3D, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0x39, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // ASL - Arithmetic Shift Left
  ASL: [
    { opcode: 0x0A, mode: ADDRESSING_MODES.ACCUMULATOR, cycles: 2 },
    { opcode: 0x06, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0x16, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 6 },
    { opcode: 0x0E, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 },
    { opcode: 0x1E, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 6 }
  ],
  
  // BBR - Branch on Bit Reset (Rockwell/WDC 65C02)
  BBR0: [{ opcode: 0x0F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR1: [{ opcode: 0x1F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR2: [{ opcode: 0x2F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR3: [{ opcode: 0x3F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR4: [{ opcode: 0x4F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR5: [{ opcode: 0x5F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR6: [{ opcode: 0x6F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBR7: [{ opcode: 0x7F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  
  // BBS - Branch on Bit Set (Rockwell/WDC 65C02)
  BBS0: [{ opcode: 0x8F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS1: [{ opcode: 0x9F, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS2: [{ opcode: 0xAF, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS3: [{ opcode: 0xBF, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS4: [{ opcode: 0xCF, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS5: [{ opcode: 0xDF, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS6: [{ opcode: 0xEF, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  BBS7: [{ opcode: 0xFF, mode: ADDRESSING_MODES.ZP_RELATIVE, cycles: 5 }],
  
  // BIT - Bit Test
  BIT: [
    { opcode: 0x89, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0x24, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x34, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x2C, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x3C, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 }
  ],
  
  // BRA - Branch Always (65C02 new)
  BRA: [{ opcode: 0x80, mode: ADDRESSING_MODES.RELATIVE, cycles: 3 }],
  
  // Branch instructions
  BPL: [{ opcode: 0x10, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BMI: [{ opcode: 0x30, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BVC: [{ opcode: 0x50, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BVS: [{ opcode: 0x70, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BCC: [{ opcode: 0x90, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BCS: [{ opcode: 0xB0, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BNE: [{ opcode: 0xD0, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  BEQ: [{ opcode: 0xF0, mode: ADDRESSING_MODES.RELATIVE, cycles: 2 }],
  
  // BRK - Break
  BRK: [{ opcode: 0x00, mode: ADDRESSING_MODES.IMPLIED, cycles: 7 }],
  
  // CMP - Compare Accumulator
  CMP: [
    { opcode: 0xC9, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xC5, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xD5, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0xD2, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0xC1, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0xD1, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0xCD, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0xDD, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0xD9, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // CPX - Compare X Register
  CPX: [
    { opcode: 0xE0, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xE4, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xEC, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 }
  ],
  
  // CPY - Compare Y Register
  CPY: [
    { opcode: 0xC0, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xC4, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xCC, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 }
  ],
  
  // DEC - Decrement
  DEC: [
    { opcode: 0x3A, mode: ADDRESSING_MODES.ACCUMULATOR, cycles: 2 },
    { opcode: 0xC6, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0xD6, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 6 },
    { opcode: 0xCE, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 },
    { opcode: 0xDE, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 7 }
  ],
  
  // EOR - Exclusive OR
  EOR: [
    { opcode: 0x49, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0x45, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x55, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x52, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0x41, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0x51, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0x4D, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x5D, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0x59, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // Flag operations
  CLC: [{ opcode: 0x18, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  SEC: [{ opcode: 0x38, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  CLI: [{ opcode: 0x58, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  SEI: [{ opcode: 0x78, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  CLV: [{ opcode: 0xB8, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  CLD: [{ opcode: 0xD8, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  SED: [{ opcode: 0xF8, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  
  // INC - Increment
  INC: [
    { opcode: 0x1A, mode: ADDRESSING_MODES.ACCUMULATOR, cycles: 2 },
    { opcode: 0xE6, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0xF6, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 6 },
    { opcode: 0xEE, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 },
    { opcode: 0xFE, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 7 }
  ],
  
  // JMP - Jump
  JMP: [
    { opcode: 0x4C, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 3 },
    { opcode: 0x6C, mode: ADDRESSING_MODES.ABSOLUTE_INDIRECT, cycles: 6 },
    { opcode: 0x7C, mode: ADDRESSING_MODES.ABSOLUTE_INDIRECT_X, cycles: 6 }
  ],
  
  // JSR - Jump to Subroutine
  JSR: [{ opcode: 0x20, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 }],
  
  // LDA - Load Accumulator
  LDA: [
    { opcode: 0xA9, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xA5, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xB5, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0xB2, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0xA1, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0xB1, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0xAD, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0xBD, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0xB9, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // LDX - Load X Register
  LDX: [
    { opcode: 0xA2, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xA6, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xB6, mode: ADDRESSING_MODES.ZERO_PAGE_Y, cycles: 4 },
    { opcode: 0xAE, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0xBE, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // LDY - Load Y Register
  LDY: [
    { opcode: 0xA0, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xA4, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xB4, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0xAC, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0xBC, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 }
  ],
  
  // LSR - Logical Shift Right
  LSR: [
    { opcode: 0x4A, mode: ADDRESSING_MODES.ACCUMULATOR, cycles: 2 },
    { opcode: 0x46, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0x56, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 6 },
    { opcode: 0x4E, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 },
    { opcode: 0x5E, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 6 }
  ],
  
  // NOP - No Operation
  NOP: [{ opcode: 0xEA, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  
  // ORA - Logical OR
  ORA: [
    { opcode: 0x09, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0x05, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x15, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x12, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0x01, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0x11, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0x0D, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x1D, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0x19, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // Stack operations
  PHA: [{ opcode: 0x48, mode: ADDRESSING_MODES.IMPLIED, cycles: 3 }],
  PLA: [{ opcode: 0x68, mode: ADDRESSING_MODES.IMPLIED, cycles: 4 }],
  PHP: [{ opcode: 0x08, mode: ADDRESSING_MODES.IMPLIED, cycles: 3 }],
  PLP: [{ opcode: 0x28, mode: ADDRESSING_MODES.IMPLIED, cycles: 4 }],
  PHX: [{ opcode: 0xDA, mode: ADDRESSING_MODES.IMPLIED, cycles: 3 }],
  PLX: [{ opcode: 0xFA, mode: ADDRESSING_MODES.IMPLIED, cycles: 4 }],
  PHY: [{ opcode: 0x5A, mode: ADDRESSING_MODES.IMPLIED, cycles: 3 }],
  PLY: [{ opcode: 0x7A, mode: ADDRESSING_MODES.IMPLIED, cycles: 4 }],
  
  // RMB - Reset Memory Bit (Rockwell/WDC 65C02)
  RMB0: [{ opcode: 0x07, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB1: [{ opcode: 0x17, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB2: [{ opcode: 0x27, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB3: [{ opcode: 0x37, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB4: [{ opcode: 0x47, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB5: [{ opcode: 0x57, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB6: [{ opcode: 0x67, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  RMB7: [{ opcode: 0x77, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  
  // ROL - Rotate Left
  ROL: [
    { opcode: 0x2A, mode: ADDRESSING_MODES.ACCUMULATOR, cycles: 2 },
    { opcode: 0x26, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0x36, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 6 },
    { opcode: 0x2E, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 },
    { opcode: 0x3E, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 6 }
  ],
  
  // ROR - Rotate Right
  ROR: [
    { opcode: 0x6A, mode: ADDRESSING_MODES.ACCUMULATOR, cycles: 2 },
    { opcode: 0x66, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0x76, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 6 },
    { opcode: 0x6E, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 },
    { opcode: 0x7E, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 6 }
  ],
  
  // RTI - Return from Interrupt
  RTI: [{ opcode: 0x40, mode: ADDRESSING_MODES.IMPLIED, cycles: 6 }],
  
  // RTS - Return from Subroutine
  RTS: [{ opcode: 0x60, mode: ADDRESSING_MODES.IMPLIED, cycles: 6 }],
  
  // SBC - Subtract with Carry
  SBC: [
    { opcode: 0xE9, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 },
    { opcode: 0xE5, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0xF5, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0xF2, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0xE1, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0xF1, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 5 },
    { opcode: 0xED, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0xFD, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 4 },
    { opcode: 0xF9, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 4 }
  ],
  
  // SMB - Set Memory Bit (Rockwell/WDC 65C02)
  SMB0: [{ opcode: 0x87, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB1: [{ opcode: 0x97, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB2: [{ opcode: 0xA7, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB3: [{ opcode: 0xB7, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB4: [{ opcode: 0xC7, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB5: [{ opcode: 0xD7, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB6: [{ opcode: 0xE7, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  SMB7: [{ opcode: 0xF7, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 }],
  
  // STA - Store Accumulator
  STA: [
    { opcode: 0x85, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x95, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x92, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT, cycles: 5 },
    { opcode: 0x81, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X, cycles: 6 },
    { opcode: 0x91, mode: ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y, cycles: 6 },
    { opcode: 0x8D, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x9D, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 5 },
    { opcode: 0x99, mode: ADDRESSING_MODES.ABSOLUTE_Y, cycles: 5 }
  ],
  
  // STP - Stop Processor (WDC 65C02)
  STP: [{ opcode: 0xDB, mode: ADDRESSING_MODES.IMPLIED, cycles: 3 }],
  
  // STX - Store X Register
  STX: [
    { opcode: 0x86, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x96, mode: ADDRESSING_MODES.ZERO_PAGE_Y, cycles: 4 },
    { opcode: 0x8E, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 }
  ],
  
  // STY - Store Y Register
  STY: [
    { opcode: 0x84, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x94, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x8C, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 }
  ],
  
  // STZ - Store Zero (65C02 new)
  STZ: [
    { opcode: 0x64, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 3 },
    { opcode: 0x74, mode: ADDRESSING_MODES.ZERO_PAGE_X, cycles: 4 },
    { opcode: 0x9C, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 4 },
    { opcode: 0x9E, mode: ADDRESSING_MODES.ABSOLUTE_X, cycles: 5 }
  ],
  
  // Register transfers
  TAX: [{ opcode: 0xAA, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  TXA: [{ opcode: 0x8A, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  DEX: [{ opcode: 0xCA, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  INX: [{ opcode: 0xE8, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  TAY: [{ opcode: 0xA8, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  TYA: [{ opcode: 0x98, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  DEY: [{ opcode: 0x88, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  INY: [{ opcode: 0xC8, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  
  // Stack transfers
  TXS: [{ opcode: 0x9A, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  TSX: [{ opcode: 0xBA, mode: ADDRESSING_MODES.IMPLIED, cycles: 2 }],
  
  // TRB - Test and Reset Bits (65C02 new)
  TRB: [
    { opcode: 0x14, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0x1C, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 }
  ],
  
  // TSB - Test and Set Bits (65C02 new)
  TSB: [
    { opcode: 0x04, mode: ADDRESSING_MODES.ZERO_PAGE, cycles: 5 },
    { opcode: 0x0C, mode: ADDRESSING_MODES.ABSOLUTE, cycles: 6 }
  ],
  
  // WAI - Wait for Interrupt (WDC 65C02)
  WAI: [{ opcode: 0xCB, mode: ADDRESSING_MODES.IMPLIED, cycles: 3 }],
  
  // WDM - Reserved for future use (William David Mensch)
  WDM: [{ opcode: 0x42, mode: ADDRESSING_MODES.IMMEDIATE, cycles: 2 }]
};

/**
 * 65C02 Assembler class - Web version
 */
class Assembler65C02 {
  constructor() {
    this.symbols = new Map();
    this.labels = new Map();
    this.memory = new Array(0x10000).fill(0);
    this.pc = 0x0600;
    this.startAddress = 0x8000;
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Assemble source code into machine code
   */
  assemble(source, startAddress = 0x8000) {
    this.reset();
    this.pc = startAddress;
    this.startAddress = startAddress;
    
    // Check for include directive and load built-in symbols
    this.checkForInclude(source);
    
    const lines = this.preprocessSource(source);
    
    // First pass: collect labels and symbols
    this.firstPass(lines);
    
    // Second pass: generate machine code
    if (this.errors.length === 0) {
      this.secondPass(lines);
    }
    
    return {
      success: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
      binary: this.memory.slice(startAddress, this.pc),
      symbols: this.symbols,
      labels: this.labels,
      startAddress: startAddress,
      endAddress: this.pc
    };
  }

  /**
   * Reset assembler state
   */
  reset() {
    this.symbols.clear();
    this.labels.clear();
    this.memory.fill(0);
    this.pc = 0x0600;
    this.startAddress = 0x0600;
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Preprocess source code
   */
  preprocessSource(source) {
    const lines = source.split('\n');
    const processed = [];
    
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      
      // Remove comments
      const commentIndex = line.indexOf(';');
      if (commentIndex !== -1) {
        line = line.substring(0, commentIndex);
      }
      
      // Trim whitespace
      line = line.trim();
      
      // Skip empty lines
      if (line.length === 0) {
        continue;
      }
      
      processed.push({
        number: i + 1,
        original: lines[i],
        text: line
      });
    }
    
    return processed;
  }

  /**
   * First pass: collect labels and symbols
   */
  firstPass(lines) {
    let currentPc = this.startAddress;
    
    for (const line of lines) {
      try {
        // Check for constant definition (SYMBOL = VALUE)
        if (line.text.includes('=') && !line.text.includes(':')) {
          const equalIndex = line.text.indexOf('=');
          const symbolName = line.text.substring(0, equalIndex).trim();
          const valueStr = line.text.substring(equalIndex + 1).trim();
          
          if (this.isValidLabel(symbolName)) {
            try {
              const value = this.parseNumber(valueStr);
              if (this.symbols.has(symbolName)) {
                this.addError(line.number, `Symbol '${symbolName}' already defined`);
              } else {
                this.symbols.set(symbolName, value);
              }
            } catch (error) {
              this.addError(line.number, `Invalid constant value: ${valueStr}`);
            }
          } else {
            this.addError(line.number, `Invalid symbol name: '${symbolName}'`);
          }
          continue; // Don't process as instruction
        }
        
        // Check for label
        if (line.text.includes(':')) {
          const colonIndex = line.text.indexOf(':');
          const labelName = line.text.substring(0, colonIndex).trim();
          
          if (this.isValidLabel(labelName)) {
            if (this.labels.has(labelName)) {
              this.addError(line.number, `Label '${labelName}' already defined`);
            } else {
              this.labels.set(labelName, currentPc);
            }
          } else {
            this.addError(line.number, `Invalid label name: '${labelName}'`);
          }
          
          // Process instruction after label
          const afterLabel = line.text.substring(colonIndex + 1).trim();
          if (afterLabel.length > 0) {
            const size = this.getInstructionSize(afterLabel);
            currentPc += size;
          }
        } else {
          // Regular instruction
          const size = this.getInstructionSize(line.text);
          currentPc += size;
        }
      } catch (error) {
        // Don't report errors in first pass, wait for second pass
      }
    }
  }

  /**
   * Second pass: generate machine code
   */
  secondPass(lines) {
    this.pc = this.startAddress;
    
    for (const line of lines) {
      try {
        let instruction = line.text;
        
        // Skip constant definitions (already processed in first pass)
        if (instruction.includes('=') && !instruction.includes(':')) {
          continue;
        }
        
        // Handle labels
        if (instruction.includes(':')) {
          const colonIndex = instruction.indexOf(':');
          instruction = instruction.substring(colonIndex + 1).trim();
        }
        
        // Skip empty instructions
        if (instruction.length === 0) {
          continue;
        }
        
        // Assemble instruction
        this.assembleInstruction(instruction, line.number);
        
      } catch (error) {
        this.addError(line.number, error.message);
      }
    }
  }

  /**
   * Assemble a single instruction
   */
  assembleInstruction(instruction, lineNumber) {
    const parts = instruction.split(/\s+/);
    const mnemonic = parts[0].toUpperCase();
    const operand = parts.slice(1).join(' ').trim();
    
    // Handle assembler directives
    if (mnemonic.startsWith('.') || mnemonic === 'ORG' || mnemonic === 'EQU') {
      this.handleDirective(mnemonic, operand, lineNumber);
      return;
    }
    
    // Find instruction in instruction set
    const instructionDef = INSTRUCTION_SET[mnemonic];
    if (!instructionDef) {
      throw new Error(`Unknown instruction: ${mnemonic}`);
    }
    
    // Determine addressing mode and find matching instruction
    const addressingMode = this.determineAddressingMode(operand, mnemonic);
    const instruction_variant = instructionDef.find(variant => variant.mode === addressingMode);
    
    if (!instruction_variant) {
      throw new Error(`Invalid addressing mode '${addressingMode}' for instruction '${mnemonic}'`);
    }
    
    // Generate machine code
    this.generateMachineCode(instruction_variant, operand, lineNumber);
  }

  /**
   * Handle assembler directives
   */
  handleDirective(directive, operand, lineNumber) {
    switch (directive.toUpperCase()) {
      case 'ORG':
      case '.ORG':
        this.pc = this.parseNumber(operand);
        break;
      case 'EQU':
      case '.EQU':
        // Handle symbol definition
        break;
      case '.INCLUDE':
        // Include directives are processed before assembly
        // This is just a placeholder for when we encounter them during assembly
        break;
      case '.BYTE':
        const bytes = operand.split(',').map(b => this.parseNumber(b.trim()));
        for (const byte of bytes) {
          this.memory[this.pc++] = byte & 0xFF;
        }
        break;
      case '.WORD':
        const words = operand.split(',').map(w => this.parseNumber(w.trim()));
        for (const word of words) {
          this.memory[this.pc++] = word & 0xFF;
          this.memory[this.pc++] = (word >> 8) & 0xFF;
        }
        break;
      default:
        throw new Error(`Unknown directive: ${directive}`);
    }
  }

  /**
   * Determine addressing mode from operand
   */
  determineAddressingMode(operand, mnemonic) {
    if (!operand) {
      return ADDRESSING_MODES.IMPLIED;
    }
    
    // Remove whitespace
    operand = operand.trim();
    
    // Special case for BBR/BBS instructions: zp,relative
    if (mnemonic && (mnemonic.startsWith('BBR') || mnemonic.startsWith('BBS'))) {
      if (operand.includes(',')) {
        return ADDRESSING_MODES.ZP_RELATIVE;
      }
    }
    
    // Immediate mode: #value
    if (operand.startsWith('#')) {
      return ADDRESSING_MODES.IMMEDIATE;
    }
    
    // Accumulator mode: A or no operand for accumulator instructions
    if (operand.toUpperCase() === 'A') {
      return ADDRESSING_MODES.ACCUMULATOR;
    }
    
    // Absolute indirect with X: (address,X)
    if (operand.match(/^\([^,]+,X\)$/i)) {
      const addr = this.parseAddressFromOperand(operand.slice(1, -3));
      return addr < 0x100 ? ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X : ADDRESSING_MODES.ABSOLUTE_INDIRECT_X;
    }
    
    // Zero page indirect with Y: (zp),Y
    if (operand.match(/^\([^,]+\),Y$/i)) {
      return ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y;
    }
    
    // Zero page indirect: (zp) or absolute indirect: (address)
    if (operand.match(/^\([^,]+\)$/)) {
      const addr = this.parseAddressFromOperand(operand.slice(1, -1));
      return addr < 0x100 ? ADDRESSING_MODES.ZERO_PAGE_INDIRECT : ADDRESSING_MODES.ABSOLUTE_INDIRECT;
    }
    
    // Indexed modes: address,X or address,Y
    if (operand.match(/,X$/i)) {
      const addr = this.parseAddressFromOperand(operand.slice(0, -2));
      return addr < 0x100 ? ADDRESSING_MODES.ZERO_PAGE_X : ADDRESSING_MODES.ABSOLUTE_X;
    }
    
    if (operand.match(/,Y$/i)) {
      const addr = this.parseAddressFromOperand(operand.slice(0, -2));
      return addr < 0x100 ? ADDRESSING_MODES.ZERO_PAGE_Y : ADDRESSING_MODES.ABSOLUTE_Y;
    }
    
    // Check for invalid indexed modes (like ,Z)
    if (operand.match(/,([^XYxy])/)) {
      // Allow comma for valid addressing modes we haven't processed yet
      if (!(mnemonic && (mnemonic.startsWith('BBR') || mnemonic.startsWith('BBS')))) {
        throw new Error(`Invalid indexed addressing mode: ${operand}`);
      }
    }
    
    // Branch instructions use relative addressing
    if (mnemonic && ['BPL', 'BMI', 'BVC', 'BVS', 'BCC', 'BCS', 'BNE', 'BEQ', 'BRA'].includes(mnemonic)) {
      return ADDRESSING_MODES.RELATIVE;
    }
    
    // Zero page vs absolute
    const addr = this.parseAddressFromOperand(operand);
    if (addr < 0x100) {
      return ADDRESSING_MODES.ZERO_PAGE;
    } else {
      return ADDRESSING_MODES.ABSOLUTE;
    }
  }

  /**
   * Parse address from operand string
   */
  parseAddressFromOperand(operand) {
    operand = operand.trim();
    
    // Check if it's a label
    if (this.labels.has(operand)) {
      return this.labels.get(operand);
    }
    
    // Check if it's a symbol
    if (this.symbols.has(operand)) {
      return this.symbols.get(operand);
    }
    
    // Parse as number
    return this.parseNumber(operand);
  }

  /**
   * Parse number from string (supports symbols and literals)
   */
  parseNumber(str) {
    str = str.trim();
    
    // Check if it's a symbol
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(str)) {
      if (this.symbols.has(str)) {
        return this.symbols.get(str);
      } else {
        throw new Error(`Undefined symbol: ${str}`);
      }
    }
    
    // Parse literal value
    // Hexadecimal: $1234 or 0x1234
    if (str.startsWith('$')) {
      return parseInt(str.slice(1), 16);
    }
    if (str.startsWith('0x') || str.startsWith('0X')) {
      return parseInt(str.slice(2), 16);
    }
    
    // Binary: %10101010
    if (str.startsWith('%')) {
      return parseInt(str.slice(1), 2);
    }
    
    // Decimal
    return parseInt(str, 10);
  }

  /**
   * Generate machine code for instruction
   */
  generateMachineCode(instruction, operand, lineNumber) {
    // Emit opcode
    this.memory[this.pc++] = instruction.opcode;
    
    // Handle operands based on addressing mode
    switch (instruction.mode) {
      case ADDRESSING_MODES.IMPLIED:
      case ADDRESSING_MODES.ACCUMULATOR:
        // No operand
        break;
        
      case ADDRESSING_MODES.IMMEDIATE:
        const immValue = this.parseNumber(operand.slice(1)); // Remove #
        this.memory[this.pc++] = immValue & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZERO_PAGE:
        const zpAddr = this.parseAddressFromOperand(operand);
        if (zpAddr > 0xFF) {
          this.addWarning(lineNumber, `Address $${zpAddr.toString(16)} truncated to zero page`);
        }
        this.memory[this.pc++] = zpAddr & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZERO_PAGE_X:
        const zpxAddr = this.parseAddressFromOperand(operand.slice(0, -2));
        if (zpxAddr > 0xFF) {
          this.addWarning(lineNumber, `Address $${zpxAddr.toString(16)} truncated to zero page`);
        }
        this.memory[this.pc++] = zpxAddr & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZERO_PAGE_Y:
        const zpyAddr = this.parseAddressFromOperand(operand.slice(0, -2));
        if (zpyAddr > 0xFF) {
          this.addWarning(lineNumber, `Address $${zpyAddr.toString(16)} truncated to zero page`);
        }
        this.memory[this.pc++] = zpyAddr & 0xFF;
        break;
        
      case ADDRESSING_MODES.ABSOLUTE:
        const absAddr = this.parseAddressFromOperand(operand);
        this.memory[this.pc++] = absAddr & 0xFF;
        this.memory[this.pc++] = (absAddr >> 8) & 0xFF;
        break;
        
      case ADDRESSING_MODES.ABSOLUTE_X:
        const absxAddr = this.parseAddressFromOperand(operand.slice(0, -2));
        this.memory[this.pc++] = absxAddr & 0xFF;
        this.memory[this.pc++] = (absxAddr >> 8) & 0xFF;
        break;
        
      case ADDRESSING_MODES.ABSOLUTE_Y:
        const absyAddr = this.parseAddressFromOperand(operand.slice(0, -2));
        this.memory[this.pc++] = absyAddr & 0xFF;
        this.memory[this.pc++] = (absyAddr >> 8) & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZERO_PAGE_INDIRECT:
        const zpIndAddr = this.parseAddressFromOperand(operand.slice(1, -1));
        if (zpIndAddr > 0xFF) {
          this.addWarning(lineNumber, `Address $${zpIndAddr.toString(16)} truncated to zero page`);
        }
        this.memory[this.pc++] = zpIndAddr & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X:
        const zpIndXAddr = this.parseAddressFromOperand(operand.slice(1, -3));
        if (zpIndXAddr > 0xFF) {
          this.addWarning(lineNumber, `Address $${zpIndXAddr.toString(16)} truncated to zero page`);
        }
        this.memory[this.pc++] = zpIndXAddr & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y:
        const zpIndYAddr = this.parseAddressFromOperand(operand.slice(1, -3));
        if (zpIndYAddr > 0xFF) {
          this.addWarning(lineNumber, `Address $${zpIndYAddr.toString(16)} truncated to zero page`);
        }
        this.memory[this.pc++] = zpIndYAddr & 0xFF;
        break;
        
      case ADDRESSING_MODES.ABSOLUTE_INDIRECT:
        const absIndAddr = this.parseAddressFromOperand(operand.slice(1, -1));
        this.memory[this.pc++] = absIndAddr & 0xFF;
        this.memory[this.pc++] = (absIndAddr >> 8) & 0xFF;
        break;
        
      case ADDRESSING_MODES.ABSOLUTE_INDIRECT_X:
        const absIndXAddr = this.parseAddressFromOperand(operand.slice(1, -3));
        this.memory[this.pc++] = absIndXAddr & 0xFF;
        this.memory[this.pc++] = (absIndXAddr >> 8) & 0xFF;
        break;
        
      case ADDRESSING_MODES.RELATIVE:
        const targetAddr = this.parseAddressFromOperand(operand);
        const offset = targetAddr - (this.pc + 1);
        if (offset < -128 || offset > 127) {
          throw new Error(`Branch target out of range: ${offset}`);
        }
        this.memory[this.pc++] = offset & 0xFF;
        break;
        
      case ADDRESSING_MODES.ZP_RELATIVE:
        // For BBR/BBS instructions: zp,relative
        const parts = operand.split(',');
        const zpRelAddr = this.parseAddressFromOperand(parts[0].trim());
        const relTarget = this.parseAddressFromOperand(parts[1].trim());
        const relOffset = relTarget - (this.pc + 2);
        if (relOffset < -128 || relOffset > 127) {
          throw new Error(`Branch target out of range: ${relOffset}`);
        }
        this.memory[this.pc++] = zpRelAddr & 0xFF;
        this.memory[this.pc++] = relOffset & 0xFF;
        break;
        
      default:
        throw new Error(`Unsupported addressing mode: ${instruction.mode}`);
    }
  }

  /**
   * Get instruction size for first pass
   */
  getInstructionSize(instruction) {
    const parts = instruction.split(/\s+/);
    const mnemonic = parts[0].toUpperCase();
    const operand = parts.slice(1).join(' ').trim();
    
    // Handle directives
    if (mnemonic.startsWith('.') || mnemonic === 'ORG' || mnemonic === 'EQU') {
      if (mnemonic === '.BYTE') {
        return operand.split(',').length;
      }
      if (mnemonic === '.WORD') {
        return operand.split(',').length * 2;
      }
      return 0;
    }
    
    // Find instruction
    const instructionDef = INSTRUCTION_SET[mnemonic];
    if (!instructionDef) {
      return 1; // Assume 1 byte for unknown instructions
    }
    
    // Determine size based on addressing mode
    const addressingMode = this.determineAddressingMode(operand, mnemonic);
    
    switch (addressingMode) {
      case ADDRESSING_MODES.IMPLIED:
      case ADDRESSING_MODES.ACCUMULATOR:
        return 1;
      case ADDRESSING_MODES.IMMEDIATE:
      case ADDRESSING_MODES.ZERO_PAGE:
      case ADDRESSING_MODES.ZERO_PAGE_X:
      case ADDRESSING_MODES.ZERO_PAGE_Y:
      case ADDRESSING_MODES.ZERO_PAGE_INDIRECT:
      case ADDRESSING_MODES.ZERO_PAGE_INDIRECT_X:
      case ADDRESSING_MODES.ZERO_PAGE_INDIRECT_Y:
      case ADDRESSING_MODES.RELATIVE:
        return 2;
      case ADDRESSING_MODES.ABSOLUTE:
      case ADDRESSING_MODES.ABSOLUTE_X:
      case ADDRESSING_MODES.ABSOLUTE_Y:
      case ADDRESSING_MODES.ABSOLUTE_INDIRECT:
      case ADDRESSING_MODES.ABSOLUTE_INDIRECT_X:
      case ADDRESSING_MODES.ZP_RELATIVE:
        return 3;
      default:
        return 1;
    }
  }

  /**
   * Check if label name is valid
   */
  isValidLabel(name) {
    return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name);
  }

  /**
   * Add error
   */
  addError(line, message) {
    this.errors.push({ line, message });
  }

  /**
   * Add warning
   */
  addWarning(line, message) {
    this.warnings.push({ line, message });
  }

  /**
   * Check for include directive and load built-in symbols
   */
  checkForInclude(source) {
    // Check if source includes w65c02sxb.inc (with or without leading whitespace)
    const includeRegex = /^\s*\.include\s+["'](w65c02sxb\.inc|sxb\.inc)["']/im;
    const match = source.match(includeRegex);
    
    console.log('Checking for include directive...');
    console.log('Regex test result:', includeRegex.test(source));
    console.log('Match result:', match);
    
    if (match) {
      console.log(`Found include directive: ${match[0]}`);
      // Load all W65C02SXB built-in symbols
      let count = 0;
      for (const [name, value] of Object.entries(W65C02SXB_SYMBOLS)) {
        this.symbols.set(name, value);
        count++;
      }
      console.log(`✓ Loaded ${count} built-in W65C02SXB symbols`);
      console.log('Sample symbols:', Array.from(this.symbols.entries()).slice(0, 5));
    } else {
      console.log('No include directive found. Include .include "w65c02sxb.inc" to use built-in symbols.');
    }
  }

  /**
   * Disassemble machine code
   */
  disassemble(binary, startAddress = 0x0600) {
    const lines = [];
    let pc = 0;
    
    // Create reverse lookup for opcodes
    const opcodeMap = new Map();
    for (const [mnemonic, variants] of Object.entries(INSTRUCTION_SET)) {
      for (const variant of variants) {
        opcodeMap.set(variant.opcode, { mnemonic, mode: variant.mode });
      }
    }
    
    while (pc < binary.length) {
      const opcode = binary[pc];
      const instruction = opcodeMap.get(opcode);
      
      if (!instruction) {
        lines.push(`${(startAddress + pc).toString(16).padStart(4, '0').toUpperCase()}: ${opcode.toString(16).padStart(2, '0').toUpperCase()} .BYTE $${opcode.toString(16).padStart(2, '0').toUpperCase()}`);
        pc++;
        continue;
      }
      
      let disasm = `${(startAddress + pc).toString(16).padStart(4, '0').toUpperCase()}: `;
      let bytes = opcode.toString(16).padStart(2, '0').toUpperCase();
      let operand = '';
      
      pc++;
      
      switch (instruction.mode) {
        case ADDRESSING_MODES.IMPLIED:
        case ADDRESSING_MODES.ACCUMULATOR:
          operand = instruction.mode === ADDRESSING_MODES.ACCUMULATOR ? 'A' : '';
          break;
          
        case ADDRESSING_MODES.IMMEDIATE:
          const immValue = binary[pc++];
          bytes += ` ${immValue.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `#$${immValue.toString(16).padStart(2, '0').toUpperCase()}`;
          break;
          
        case ADDRESSING_MODES.ZERO_PAGE:
          const zpAddr = binary[pc++];
          bytes += ` ${zpAddr.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `$${zpAddr.toString(16).padStart(2, '0').toUpperCase()}`;
          break;
          
        case ADDRESSING_MODES.ZERO_PAGE_X:
          const zpxAddr = binary[pc++];
          bytes += ` ${zpxAddr.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `$${zpxAddr.toString(16).padStart(2, '0').toUpperCase()},X`;
          break;
          
        case ADDRESSING_MODES.ZERO_PAGE_Y:
          const zpyAddr = binary[pc++];
          bytes += ` ${zpyAddr.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `$${zpyAddr.toString(16).padStart(2, '0').toUpperCase()},Y`;
          break;
          
        case ADDRESSING_MODES.ABSOLUTE:
          const absLo = binary[pc++];
          const absHi = binary[pc++];
          const absAddr = absLo | (absHi << 8);
          bytes += ` ${absLo.toString(16).padStart(2, '0').toUpperCase()} ${absHi.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `$${absAddr.toString(16).padStart(4, '0').toUpperCase()}`;
          break;
          
        case ADDRESSING_MODES.ABSOLUTE_X:
          const absxLo = binary[pc++];
          const absxHi = binary[pc++];
          const absxAddr = absxLo | (absxHi << 8);
          bytes += ` ${absxLo.toString(16).padStart(2, '0').toUpperCase()} ${absxHi.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `$${absxAddr.toString(16).padStart(4, '0').toUpperCase()},X`;
          break;
          
        case ADDRESSING_MODES.ABSOLUTE_Y:
          const absyLo = binary[pc++];
          const absyHi = binary[pc++];
          const absyAddr = absyLo | (absyHi << 8);
          bytes += ` ${absyLo.toString(16).padStart(2, '0').toUpperCase()} ${absyHi.toString(16).padStart(2, '0').toUpperCase()}`;
          operand = `$${absyAddr.toString(16).padStart(4, '0').toUpperCase()},Y`;
          break;
          
        case ADDRESSING_MODES.RELATIVE:
          const relOffset = binary[pc++];
          bytes += ` ${relOffset.toString(16).padStart(2, '0').toUpperCase()}`;
          const targetAddr = (startAddress + pc + (relOffset > 127 ? relOffset - 256 : relOffset)) & 0xFFFF;
          operand = `$${targetAddr.toString(16).padStart(4, '0').toUpperCase()}`;
          break;
          
        // Add other addressing modes as needed
        default:
          operand = '???';
      }
      
      disasm += `${bytes.padEnd(8)} ${instruction.mnemonic} ${operand}`.trim();
      lines.push(disasm);
    }
    
    return lines.join('\n');
  }
}

// Export for ES6 modules
export { Assembler65C02, INSTRUCTION_SET, ADDRESSING_MODES };
