#!/usr/bin/env python3
"""
Build full 128KB ROM from assembled Bank 3.

Banks 0-2 are empty (erased Flash = $FF), Bank 3 is our firmware.
"""

import hashlib
from pathlib import Path

# Configuration
BANK_SIZE = 0x8000  # 32KB per bank
EMPTY_BYTE = 0xFF   # Erased flash value
BANK3_FILE = "build/bank3.bin"
OUTPUT_FILE = "sxb.bin"
REFERENCE_FILE = "firmware-dump.bin"

def main():
    # Check if Bank 3 exists
    bank3_path = Path(BANK3_FILE)
    if not bank3_path.exists():
        print(f"Error: {BANK3_FILE} not found. Run 'make' first.")
        return 1
    
    # Read Bank 3
    bank3_data = bank3_path.read_bytes()
    if len(bank3_data) != BANK_SIZE:
        print(f"Error: {BANK3_FILE} is {len(bank3_data)} bytes, expected {BANK_SIZE}")
        return 1
    
    # Create empty banks (erased flash)
    empty_bank = bytes([EMPTY_BYTE] * BANK_SIZE)
    
    # Combine: Bank0 + Bank1 + Bank2 + Bank3
    full_rom = empty_bank + empty_bank + empty_bank + bank3_data
    
    # Write output
    output_path = Path(OUTPUT_FILE)
    output_path.write_bytes(full_rom)
    print(f"Created {OUTPUT_FILE} ({len(full_rom) // 1024}KB)")
    
    # Calculate MD5
    md5 = hashlib.md5(full_rom).hexdigest()
    print(f"MD5: {md5}")
    
    # Compare with reference if exists
    ref_path = Path(REFERENCE_FILE)
    if ref_path.exists():
        ref_data = ref_path.read_bytes()
        ref_md5 = hashlib.md5(ref_data).hexdigest()
        if md5 == ref_md5:
            print(f"✓ Matches {REFERENCE_FILE} perfectly!")
        else:
            print(f"✗ Does not match {REFERENCE_FILE}")
            print(f"  Expected: {ref_md5}")
            return 1
    
    return 0

if __name__ == "__main__":
    exit(main())
