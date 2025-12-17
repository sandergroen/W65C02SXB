#===============================================================================
# W65C02SXB Firmware Makefile
#===============================================================================
# Purpose: Build system for reverse-engineered WDC firmware
# Tools Required: cc65 suite (ca65, ld65), Python 3
# Target: sxb.bin (128KB ROM image, identical to firmware-dump.bin)
#===============================================================================

# Toolchain
AS       = ca65
LD       = ld65
PYTHON   = python3

# Directories
SRC_DIR   = src
BUILD_DIR = build

# Compiler/Assembler flags
ASFLAGS  = -t none -l $(BUILD_DIR)/$(<F).lst -I $(SRC_DIR)

# Linker flags (builds 32KB Bank 3)
LDFLAGS  = -C sxb.cfg -m $(BUILD_DIR)/sxb.map -vm

# Source files
SOURCES  = $(SRC_DIR)/data.s \
           $(SRC_DIR)/main.s

# Object files
OBJECTS  = $(SOURCES:$(SRC_DIR)/%.s=$(BUILD_DIR)/%.o)

# Output binary (128KB, matches firmware-dump.bin)
TARGET    = sxb.bin
REFERENCE = firmware-dump.bin

#===============================================================================
# Build Rules
#===============================================================================

.PHONY: all clean verify help

# Default target - Build complete 128KB ROM
all: dirs $(BUILD_DIR)/bank3.bin
	@$(PYTHON) build_full.py

# Create build directory
dirs:
	@mkdir -p $(BUILD_DIR)

# Link object files into Bank 3 (32KB intermediate)
$(BUILD_DIR)/bank3.bin: $(OBJECTS) sxb.cfg
	@echo "Linking Bank 3..."
	$(LD) $(LDFLAGS) -o $@ $(OBJECTS)

# Assemble source files
$(BUILD_DIR)/%.o: $(SRC_DIR)/%.s
	@echo "Assembling $<..."
	$(AS) $(ASFLAGS) -o $@ $<

# Verify build output
verify: $(TARGET)
	@echo "Verifying $(TARGET)..."
	@SIZE=$$(wc -c < $(TARGET) | tr -d ' '); \
	if [ $$SIZE -eq 131072 ]; then \
		echo "✓ Binary size correct: $$SIZE bytes (128KB)"; \
	else \
		echo "✗ Binary size incorrect: $$SIZE bytes (expected 131072)"; \
	fi

# Clean build artifacts
clean:
	@echo "Cleaning build artifacts..."
	rm -rf $(BUILD_DIR)
	rm -f $(TARGET)
	@echo "Clean complete."

# Help target
help:
	@echo "W65C02SXB Firmware Build System"
	@echo "================================"
	@echo ""
	@echo "Targets:"
	@echo "  all     - Build 128KB ROM (default, matches firmware-dump.bin)"
	@echo "  clean   - Remove build artifacts"
	@echo "  verify  - Verify binary size"
	@echo "  help    - Show this help message"
	@echo ""
	@echo "Usage:"
	@echo "  make        # Build firmware (128KB)"
	@echo "  make clean  # Clean build"

#===============================================================================
# Dependencies
#===============================================================================
$(OBJECTS): $(SRC_DIR)/inc/w65c02sxb.inc \
            $(SRC_DIR)/inc/w65c22.inc \
            $(SRC_DIR)/inc/w65c51.inc \
            $(SRC_DIR)/inc/w65c21.inc
