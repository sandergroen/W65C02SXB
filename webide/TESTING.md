# Testing Guide for W65C02SXB Web IDE Development

## Overview

**Always test new features with Python first!** This lets you validate protocol assumptions and hardware behavior before dealing with browser API complexity.

## Philosophy

1. **Python = Fast Iteration** - Test hardware communication without browser overhead
2. **Validate Assumptions** - Confirm protocol details before JavaScript implementation  
3. **Debug in Isolation** - Troubleshoot serial communication without Web Serial API complexity
4. **Hardware Reference** - Python tests document working protocol sequences

## Test Files

### Available Test Scripts

| File | Purpose | When to Use |
|------|---------|-------------|
| `test_sxb.py` | **Comprehensive test suite** | Primary testing tool - run all tests or specific features |
| `sxb.py` | Full implementation reference | Complete protocol implementation (for advanced usage) |
| `SINGLE_STEP_DIAGNOSIS.md` | **Single-step issue analysis** | Understanding why single-step debugging doesn't work |

The `test_sxb.py` script consolidates all testing functionality into one organized tool with multiple test modes.

## Testing Workflow

### Step-by-Step Process

```
┌─────────────────────────────────────────────────────────┐
│ 1. Design Feature                                       │
│    - Define what you want to implement                  │
│    - Identify required protocol commands                │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 2. Write Python Test                                    │
│    - Create test script in webide/                      │
│    - Implement protocol sequence                        │
│    - Add logging for debugging                          │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 3. Test on Hardware                                     │
│    - Connect W65C02SXB board                           │
│    - Run: python3 test_yourfeature.py                  │
│    - Verify expected behavior                           │
│    - Debug any issues with detailed logs                │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 4. Implement in JavaScript                              │
│    - Port working Python code to JS                     │
│    - Follow serial.js patterns                          │
│    - Use async/await properly                           │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 5. Verify in Browser                                    │
│    - Test with Web Serial API                           │
│    - Compare behavior with Python version               │
│    - Fix any browser-specific issues                    │
└─────────────────────────────────────────────────────────┘
```

## Python Test Template

### Basic Test Structure

```python
#!/usr/bin/env python3
"""
Test: [Feature Name]
Purpose: [What this test validates]
Expected: [Expected hardware behavior]
"""

import serial
import time
import sys

# Configuration
SERIAL_PORT = '/dev/cu.usbserial-FTB6AJMV'  # Adjust for your system
BAUD_RATE = 57600

def handshake(ser):
    """Perform protocol handshake."""
    print("Sending handshake...")
    ser.write(bytes([0x55, 0xAA]))
    
    response = ser.read(1)
    if len(response) == 0:
        print("ERROR: No handshake response")
        return False
    
    if response[0] != 0xCC:
        print(f"ERROR: Wrong handshake: got 0x{response[0]:02X}, expected 0xCC")
        return False
    
    print("✓ Handshake successful")

## Usage

### Running Tests

```bash
# Run all tests (auto-detect port)
python3 test_sxb.py

# Specify port manually
python3 test_sxb.py --port /dev/cu.usbserial-XXXXXX

# Run specific test
python3 test_sxb.py --test handshake
python3 test_sxb.py --test rom
python3 test_sxb.py --test ram
python3 test_sxb.py --test state
python3 test_sxb.py --test execute
python3 test_sxb.py --test stub

# View help
python3 test_sxb.py --help
```

### Available Tests

| Test Name | Status | Description | What It Tests |
|-----------|--------|-------------|---------------|
| **Basic Protocol Tests (All Working ✓)** ||||
| `handshake` | ✓ | Basic protocol handshake | Send 0x55 0xAA → expect 0xCC |
| `rom` | ✓ | Read ROM header | Memory read from $8000 (firmware) |
| `ram` | ✓ | RAM read/write cycle | Write test pattern and verify |
| `state` | ✓ | Read CPU state | Parse CPU registers from $7E00 |
| `execute` | ✓ | Execute simple code | Run code that writes value to RAM |
| **Single-Step Debugging Tests** ||||
| `stub` | ✓ | Working single-step | Manual register save technique (WORKS!) |
| `simple` | ✓ | Execution verification | Confirms code executes (marker test) |
| **Firmware Analysis Tests (Diagnostic)** ||||
| `timing` | ⚠️ | State capture timing | Proves firmware doesn't auto-save state |
| `brk` | ⚠️ | Manual register save | Shows workaround technique |
| `program` | ⚠️ | IDE example program | Demonstrates firmware limitation |
| **All Tests** ||||
| `all` | ✓ | Run all basic tests | Complete working test suite |

### Key Findings

**✓ What Works:**
- All basic protocol commands (read/write memory, execute)
- Single-step debugging using **manual register save technique**
- Code execution with proper JMP return to monitor

**❌ What Doesn't Work:**
- Automatic CPU state save after EXECUTE command (firmware limitation)
- BRK-based debugging (IRQ handler doesn't return properly from user code)
- Original stub technique (relied on firmware saving state)

## Testing Workflow

### Step-by-Step Process

```
┌─────────────────────────────────────────────────────────┐
│ 1. Design Feature                                       │
│    - Define what you want to implement                  │
│    - Identify required protocol commands                │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 2. Test with Python                                     │
│    - Use test_sxb.py for existing features              │
│    - Add new test function if needed                    │
│    - Verify expected behavior on hardware               │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 3. Implement in JavaScript                              │
│    - Port working Python code to JS                     │
│    - Follow serial.js patterns                          │
│    - Use async/await properly                           │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ 4. Verify in Browser                                    │
│    - Test with Web Serial API                           │
│    - Compare behavior with Python version               │
│    - Fix any browser-specific issues                    │
└─────────────────────────────────────────────────────────┘
```

## Python Test Template

### Adding a New Test to test_sxb.py

```python
def test_my_feature(ser):
    """Test description here"""
    print("\n" + "="*60)
    print("TEST: My Feature Name")
    print("="*60)
    
    try:
        # Your test implementation
        print("Step 1: Doing something...")
        # ... test code ...
        
        print("✓ Test successful")
        return True
    except Exception as e:
        print(f"❌ Test failed: {e}")
        return False

# Then add to main() function:
# elif args.test == 'myfeature':
#     success = test_my_feature(ser)
```

## Common Test Scenarios

### 1. Testing Memory Read

```python
def test_memory_read(ser, address, length):
    """Test reading memory from address."""
    data = read_memory(ser, address, length)
    print(f"Read {len(data)} bytes from ${address:04X}")
    print(f"Data: {hex_dump(data)}")
    return data
```

### 2. Testing Memory Write

```python
def test_memory_write(ser, address, data):
    """Test writing data to memory."""
    write_memory(ser, address, data)
    
    # Verify by reading back
    verify = read_memory(ser, address, len(data))
    
    if verify == data:
        print("✓ Write verified")
        return True
    else:
        print("✗ Write verification failed")
        return False
```

### 3. Testing Code Execution

```python
def test_execute(ser, code_address):
    """Test executing code from address."""
    # Write code to memory
    code = [0xA9, 0x42, 0x4C, 0xA9, 0x81]  # LDA #$42, JMP $81A9
    write_memory(ser, code_address, code)
    
    # Set CPU state
    exec_addr = code_address - 1  # RTI trick
    cpu_state = [0]*16
    cpu_state[6] = exec_addr & 0xFF
    cpu_state[7] = (exec_addr >> 8) & 0xFF
    cpu_state[10] = 0xFF  # Stack pointer
    cpu_state[13] = 1     # CPU mode (6502)
    write_memory(ser, STATE_ADDR, cpu_state)
    
    # Execute
    execute_code(ser)
    time.sleep(0.1)
    
    # Read result
    result = read_memory(ser, STATE_ADDR, 1)
    return result[0] == 0x42
```

### 4. Testing New Command

```python
def test_new_command(ser, param1, param2):
    """Test a new protocol command."""
    send_command(ser, 0x06)  # Your new command code
    
    # Send parameters
    ser.write(bytes([param1, param2]))
    ser.flush()
    
    # Read response
    response = ser.read(expected_bytes)
    
    # Validate response
    if len(response) == expected_bytes:
        print("✓ Command successful")
        return True
    else:
        print(f"✗ Expected {expected_bytes}, got {len(response)}")
        return False
```
    
    # Define your new command
    CMD_NEW = 0x06  # Example command ID
    
    cmd = bytes([CMD_NEW, param1, param2])
    print(f"Sending command: {' '.join(f'{b:02X}' for b in cmd)}")
    ser.write(cmd)
    
    # Read expected response
    response = ser.read(4)  # Adjust based on expected response size
    
    print(f"Response: {' '.join(f'{b:02X}' for b in response)}")
    
    return response
```

## Debugging Tips

### Enable Verbose Logging

```python
import logging

logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

def handshake(ser):
    logger.debug("Sending handshake: 55 AA")
    ser.write(bytes([0x55, 0xAA]))
    
    response = ser.read(1)
    logger.debug(f"Received: {response.hex().upper()}")
    
    # ... rest of handshake
```

### Hexdump Utility

```python
def hexdump(data, offset=0):
    """Pretty print hex dump of data."""
    for i in range(0, len(data), 16):
        chunk = data[i:i+16]
        hex_part = " ".join(f"{b:02X}" for b in chunk)
        ascii_part = "".join(chr(b) if 32 <= b < 127 else "." for b in chunk)
        print(f"{offset+i:04X}: {hex_part:<48} {ascii_part}")
```

### Timeout Handling

```python
def safe_read(ser, length, timeout=2):
    """Read with explicit timeout and error handling."""
    original_timeout = ser.timeout
    ser.timeout = timeout
    
    try:
        data = ser.read(length)
        if len(data) < length:
            print(f"WARNING: Timeout, expected {length} bytes, got {len(data)}")
        return data
    finally:
        ser.timeout = original_timeout
```

## Example: Testing a New Feature

Let's say you want to add a "Read Registers" feature to the Web IDE.

### Step 1: Create Python Test

Create `webide/test_read_registers.py`:

```python
#!/usr/bin/env python3
"""
Test: Read CPU Registers
Purpose: Verify reading all registers from CPU state area
Expected: Read $7E00-$7E0D (14 bytes) containing register values
"""

import serial
import time

SERIAL_PORT = '/dev/cu.usbserial-FTB6AJMV'
BAUD_RATE = 57600
CPU_STATE_ADDR = 0x7E00

def handshake(ser):
    ser.write(bytes([0x55, 0xAA]))
    response = ser.read(1)
    return len(response) > 0 and response[0] == 0xCC

def read_memory(ser, address, length):
    if not handshake(ser):
        return None
    
    cmd = bytes([
        0x03,  # READ_MEM command
        address & 0xFF,
        (address >> 8) & 0xFF,
        (address >> 16) & 0xFF,
        length & 0xFF,
        (length >> 8) & 0xFF
    ])
    ser.write(cmd)
    return ser.read(length)

def test_read_registers(ser):
    print("Reading CPU state...")
    data = read_memory(ser, CPU_STATE_ADDR, 14)
    
    if not data or len(data) < 14:
        print("✗ Failed to read CPU state")
        return False
    
    # Parse registers
    a_reg = data[0]
    x_reg = data[2]
    y_reg = data[4]
    pc = data[6] | (data[7] << 8)
    sp = data[10]
    flags = data[9]
    
    print("\n=== CPU Registers ===")
    print(f"A:  ${a_reg:02X}")
    print(f"X:  ${x_reg:02X}")
    print(f"Y:  ${y_reg:02X}")
    print(f"PC: ${pc:04X}")
    print(f"SP: ${sp:02X}")
    print(f"P:  ${flags:02X} (NV-BDIZC)")
    print("===================\n")
    
    print("✓ Register read successful")
    return True

def main():
    with serial.Serial(SERIAL_PORT, BAUD_RATE, timeout=2) as ser:
        time.sleep(0.1)
        
        if test_read_registers(ser):
            print("\n✓✓✓ Test PASSED ✓✓✓")
        else:
            print("\n✗✗✗ Test FAILED ✗✗✗")

if __name__ == "__main__":
    main()
```

### Step 2: Run Test

```bash
cd webide
python3 test_read_registers.py
```

### Step 3: Verify Output

```
Reading CPU state...

=== CPU Registers ===
A:  $00
X:  $00
Y:  $00
PC: $8000
SP: $FF
P:  $34 (NV-BDIZC)
===================

✓ Register read successful

✓✓✓ Test PASSED ✓✓✓
```

### Step 4: Implement in JavaScript

Now that you know it works, add to `serial.js`:

```javascript
async function readRegisters() {
    try {
        const cpuState = await readMemory(0x7E00, 14);
        
        return {
            A: cpuState[0],
            X: cpuState[2],
            Y: cpuState[4],
            PC: cpuState[6] | (cpuState[7] << 8),
            SP: cpuState[10],
            P: cpuState[9]
        };
    } catch (error) {
        console.error('Failed to read registers:', error);
        throw error;
    }
}
```

## Serial Port Setup

### Finding Your Serial Port

**macOS:**
```bash
ls /dev/cu.*
# Look for: /dev/cu.usbserial-XXXXXXXX
```

**Linux:**
```bash
ls /dev/ttyUSB*
# Look for: /dev/ttyUSB0 or similar
```

**Windows:**
```cmd
# Check Device Manager → Ports (COM & LPT)
# Look for: COM3, COM4, etc.
```

### Installing pyserial

```bash
pip3 install pyserial
```

## Best Practices

### ✅ Do

- **Test incrementally** - Start with simple tests, build complexity
- **Log everything** - Print sent/received bytes for debugging
- **Verify assumptions** - Don't guess protocol details, test them
- **Compare with sxb.py** - Use it as reference for proven patterns
- **Add timeouts** - Prevent tests from hanging
- **Test error cases** - What happens with wrong commands?

### ❌ Don't

- **Skip Python tests** - They save time in the long run
- **Test in browser first** - Web Serial API adds complexity
- **Assume protocol details** - Verify with hardware
- **Ignore timeouts** - Tests should fail fast
- **Hardcode values** - Use constants for addresses/commands

## Quick Reference

### Essential Commands

| Command | Code | Parameters | Response |
|---------|------|------------|----------|
| READ_MEM | 0x03 | addr(3), len(2) | len bytes |
| WRITE_MEM | 0x02 | addr(3), len(2), data | none |
| EXECUTE | 0x05 | none | none |

### Key Addresses

| Address | Purpose |
|---------|---------|
| $7E00 | CPU state area start |
| $7E00-$7E01 | A register (16-bit) |
| $7E02-$7E03 | X register |
| $7E04-$7E05 | Y register |
| $7E06-$7E07 | PC (Program Counter) |
| $7E0A | Stack Pointer |
| $1000-$7DFF | Safe RAM for user programs |

## Troubleshooting

### No Handshake Response

```python
# Try flushing buffers first
ser.reset_input_buffer()
ser.reset_output_buffer()
time.sleep(0.1)

# Then handshake
ser.write(bytes([0x55, 0xAA]))
```

### Timeout on Read

```python
# Increase timeout
ser.timeout = 5

# Or check if data is available
if ser.in_waiting > 0:
    data = ser.read(ser.in_waiting)
```

### Wrong Data Received

```python
# Verify command format
cmd = bytes([0x03, 0x00, 0x1E, 0x00, 0x10, 0x00])
print("Command:", " ".join(f"{b:02X}" for b in cmd))

# Check response
response = ser.read(16)
print("Response:", " ".join(f"{b:02X}" for b in response))
```

## Summary

**Testing workflow:**

1. ✅ **Python test FIRST** → Fast validation
2. ✅ **Verify on hardware** → Confirm assumptions
3. ✅ **JavaScript implementation** → Port working code
4. ✅ **Browser verification** → Final integration

**Remember:** 30 minutes in Python saves hours in JavaScript debugging!

## Single-Step Debugging Issue

⚠️ **IMPORTANT**: Testing revealed that single-step debugging **does not work correctly** with the current firmware.

### The Problem

The Web IDE's single-step feature attempts to execute one instruction at a time by:
1. Reading the instruction at PC
2. Building a "stub" in RAM: `[instruction] + JMP $81A9`
3. Setting CPU state PC to the stub address ($0300)
4. Executing via the EXECUTE command (0x05)
5. Reading updated CPU state

**Issue**: The firmware's EXECUTE command does NOT save updated CPU state back to $7E00 after execution completes. This means:
- Register values (A, X, Y) don't update
- PC stays at the stub address instead of advancing
- Cannot track program execution properly

### Test Results

```bash
# Run diagnostic tests
python3 test_sxb.py --test simple    # Shows execution doesn't update state
python3 test_sxb.py --test program   # Shows A register never changes
```

Example output showing the problem:
```
Step 6:
  PC=$100C, A=$00
  Instruction: 69 01           ← ADC #$01 (should set A=1)
  Stub at $0300: 69 01 EA 4C A9 81
  After exec: PC=$0300, A=$00  ← A still 0! PC didn't advance!
```

### Root Cause

The W65C02SXB firmware's EXECUTE command (0x05):
- ✅ Loads CPU state from $7E00
- ✅ Executes from the PC in that state
- ❌ Does NOT save updated state back to $7E00

### The Solution: Manual Register Save ✓

**Testing discovered a working workaround:** Manually save registers in the stub code!

Instead of relying on firmware to save state, the stub explicitly writes registers to $7E00:

```asm
; Working single-step stub technique:
STUB_ADDR = $0300

stub_code:
    [instruction]           ; Execute the target instruction (1-3 bytes)
    STA $7E00              ; Manually save A register
    STX $7E02              ; Manually save X register
    STY $7E04              ; Manually save Y register
    PHP                    ; Push flags to stack
    PLA                    ; Pull into A
    STA $7E0C              ; Save flags to $7E0C
    JMP $81A9              ; Return to monitor
```

### Test Verification

```bash
# Test the working manual save technique
python3 test_sxb.py --test stub

# Output shows registers ARE updated:
Step 1: PC=$1000, A=$00, X=$00
  Instruction: A9 05        ← LDA #$05

Step 2: PC=$1002, A=$05, X=$00   ← A updated to $05!
  Instruction: 18           ← CLC

Step 3: PC=$1003, A=$05, X=$00
  Instruction: 69 03        ← ADC #$03

Step 4: PC=$1005, A=$08, X=$00   ← A updated to $08!
  Instruction: AA           ← TAX

Final state: A=$08, X=$08        ← Both registers correct!
✓ Single-step with manual save works!
```

### Implementation Notes

**For Web IDE developers:**

The `singleStep()` function in `serial.js` needs to use this manual save technique:

1. Read instruction at PC
2. Calculate instruction length
3. Build stub with manual register save:
   - Original instruction bytes
   - `STA $7E00` (opcode: `8D 00 7E`)
   - `STX $7E02` (opcode: `8E 02 7E`)
   - `STY $7E04` (opcode: `8C 04 7E`)
   - `PHP` (opcode: `08`)
   - `PLA` (opcode: `68`)
   - `STA $7E0C` (opcode: `8D 0C 7E`)
   - `JMP $81A9` (opcode: `4C A9 81`)
4. Write stub to $0300
5. Set PC in state to $0300
6. Execute via command 0x05
7. Read updated state from $7E00
8. Manually update PC to next instruction (original PC + instruction length)

**Key insight:** We bypass the firmware's missing state-save by doing it ourselves in the stub code. This adds ~15 bytes per step but provides working single-step debugging!

When code jumps back to monitor via `JMP $81A9`, the firmware doesn't capture and save the post-execution CPU state. We can't read the actual CPU registers directly.

### Current Status

**Single-step debugging is NOT functional** in the Web IDE due to firmware limitations.

### Recommendation

1. **Disable the Step button** in the Web IDE UI
2. **Add documentation** explaining the limitation
3. **Alternative**: Use breakpoints or complete program execution instead
4. **Long-term**: Implement a 65C02 emulator in JavaScript for true debugging

See [`SINGLE_STEP_DIAGNOSIS.md`](SINGLE_STEP_DIAGNOSIS.md) for complete analysis and potential solutions.

---

*Need help? Check existing test files in `webide/` for more examples.*
