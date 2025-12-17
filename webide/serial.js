let connectButton, disconnectButton, btnState, btnInfo;
let port, writer, reader;
const stateAddress = 0x7e00;

// Receive buffer for incoming serial data
let receiveBuffer = [];
let readerRunning = false;

// Start continuous reading in background
async function startReader() {
    if (readerRunning) return;
    readerRunning = true;
    
    console.log('Starting background reader');
    
    while (readerRunning && reader) {
        try {
            const { value, done } = await reader.read();
            if (done) {
                console.log('Reader: stream closed');
                break;
            }
            if (value && value.length > 0) {
                console.log(`Reader: received ${value.length} bytes`);
                for (const byte of value) {
                    receiveBuffer.push(byte);
                }
            }
        } catch (error) {
            if (readerRunning) {
                console.error('Reader error:', error);
            }
            break;
        }
    }
    
    readerRunning = false;
    console.log('Background reader stopped');
}

function stopReader() {
    readerRunning = false;
}

// Command mutex to prevent concurrent serial operations
let commandInProgress = false;
let commandQueue = [];

function setButtonsEnabled(enabled) {
    const stateBtn = document.getElementById('getstate');
    const infoBtn = document.getElementById('getinfo');
    const sendBtn = document.getElementById('sendButton');
    const stepBtn = document.getElementById('stepButton');
    const memoryBtn = document.getElementById('memoryBtn');
    if (stateBtn) stateBtn.disabled = !enabled;
    if (infoBtn) infoBtn.disabled = !enabled;
    if (sendBtn) sendBtn.disabled = !enabled;
    if (stepBtn) stepBtn.disabled = !enabled;
    if (memoryBtn) memoryBtn.disabled = !enabled;
}

/**
 * Try to acquire the command lock
 * @returns {boolean} true if lock acquired, false if busy
 */
function tryAcquireCommandLock() {
    if (commandInProgress) {
        return false;
    }
    commandInProgress = true;
    setButtonsEnabled(false);
    return true;
}

/**
 * Acquire command lock, waiting if necessary
 * For use in sendCommand
 */
async function acquireCommandLock() {
    if (!commandInProgress) {
        commandInProgress = true;
        setButtonsEnabled(false);
        return true;
    }
    
    // Wait in queue
    console.log('Command in progress, queuing...');
    return new Promise((resolve) => {
        commandQueue.push(() => {
            commandInProgress = true;
            setButtonsEnabled(false);
            resolve(true);
        });
    });
}

function releaseCommandLock() {
    if (commandQueue.length > 0) {
        // Process next queued command
        const next = commandQueue.shift();
        next();
    } else {
        commandInProgress = false;
        setButtonsEnabled(true);
    }
}

// Update connection status in UI
function updateConnectionStatus(connected) {
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');
    const connectBtn = document.getElementById('connectButton');
    const disconnectBtn = document.getElementById('disconnectButton');
    const stateBtn = document.getElementById('getstate');
    const infoBtn = document.getElementById('getinfo');
    const memoryBtn = document.getElementById('memoryBtn');
    
    if (connected) {
        statusDot.classList.remove('disconnected');
        statusDot.classList.add('connected');
        statusText.textContent = 'Connected';
        connectBtn.style.display = 'none';
        disconnectBtn.style.display = 'inline-block';
        stateBtn.disabled = false;
        infoBtn.disabled = false;
        if (memoryBtn) memoryBtn.disabled = false;
    } else {
        statusDot.classList.remove('connected');
        statusDot.classList.add('disconnected');
        statusText.textContent = 'Disconnected';
        connectBtn.style.display = 'inline-block';
        disconnectBtn.style.display = 'none';
        stateBtn.disabled = true;
        infoBtn.disabled = true;
        if (memoryBtn) memoryBtn.disabled = true;
    }
}

// Disconnect from serial port
async function disconnect() {
    try {
        // Stop background reader first
        stopReader();
        
        if (reader) {
            await reader.cancel();
            reader.releaseLock();
            reader = null;
        }
        if (writer) {
            await writer.close();
            writer.releaseLock();
            writer = null;
        }
        if (port) {
            await port.close();
            port = null;
        }
        
        // Clear receive buffer
        receiveBuffer = [];
        
        document.getElementById('controls').style.display = 'none';
        updateConnectionStatus(false);
        console.log('Disconnected successfully');
    } catch (err) {
        console.error('Error during disconnect:', err);
    }
}

const filters = [
    { usbVendorId: 0x0403, usbProductId: 0x6001 }
];

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing serial interface');
    
    // Check if Web Serial API is supported
    if (!('serial' in navigator)) {
        console.error('Web Serial API not supported');
        alert('Web Serial API is not supported in this browser. Please use Chrome, Edge, or another Chromium-based browser.');
        return;
    }
    
    // Get DOM elements
    connectButton = document.getElementById('connectButton');
    btnState = document.getElementById('getstate');
    btnInfo = document.getElementById('getinfo');
    const memoryBtn = document.getElementById('memoryBtn');
    const stepBtn = document.getElementById('stepButton');

    console.log('Button elements found:', {
        connectButton: !!connectButton,
        btnState: !!btnState,
        btnInfo: !!btnInfo
    });

    // Get disconnect button
    disconnectButton = document.getElementById('disconnectButton');

    // Add event listeners
    if (connectButton) {
        connectButton.addEventListener('click', async () => {
            console.log('Connect button clicked');
            try {
                port = await navigator.serial.requestPort({ filters });
                await port.open({ baudRate: 57600 });
                writer = port.writable.getWriter();
                reader = port.readable.getReader();

                // Clear receive buffer
                receiveBuffer = [];
                
                // Start background reader
                startReader();
                
                // Wait for connection to stabilize and collect any stale data
                // The USB FIFO may have residual bytes from previous sessions
                await new Promise(resolve => setTimeout(resolve, 100));
                
                // Flush any stale data - keep reading until buffer stops growing
                let prevLen = -1;
                let flushAttempts = 0;
                while (receiveBuffer.length !== prevLen && flushAttempts < 10) {
                    prevLen = receiveBuffer.length;
                    await new Promise(resolve => setTimeout(resolve, 50));
                    flushAttempts++;
                }
                
                if (receiveBuffer.length > 0) {
                    console.log(`Flushing ${receiveBuffer.length} stale bytes from buffer:`, 
                        receiveBuffer.map(b => '0x' + b.toString(16).padStart(2, '0')));
                    receiveBuffer = [];
                }
                
                // Final stabilization delay
                await new Promise(resolve => setTimeout(resolve, 100));

                updateConnectionStatus(true);
                
                // Enable buttons after connection
                if (btnState) btnState.disabled = false;
                if (btnInfo) btnInfo.disabled = false;
                if (memoryBtn) memoryBtn.disabled = false;
                if (stepBtn) stepBtn.disabled = false;
                
                console.log('Connected successfully');
            } catch (err) {
                console.error('Failed to connect to the serial port:', err);
            }
        });
    }

    if (disconnectButton) {
        disconnectButton.addEventListener('click', async () => {
            console.log('Disconnect button clicked');
            await disconnect();
        });
    }

    if (btnInfo) {
        btnInfo.addEventListener('click', async () => {
            console.log('Info button clicked');
            if (!port || !writer || !reader) {
                console.error('Not connected to serial port');
                alert('Please connect to the SBC first');
                return;
            }
            await sendCommand(['info']);
        });
    }
    
    if (btnState) {
        btnState.addEventListener('click', async () => {
            console.log('State button clicked');
            if (!port || !writer || !reader) {
                console.error('Not connected to serial port');
                alert('Please connect to the SBC first');
                return;
            }
            await sendCommand(['getstate']);
        });
    }
    
    if (stepBtn) {
        stepBtn.addEventListener('click', async () => {
            console.log('Step button clicked');
            if (!port || !writer || !reader) {
                console.error('Not connected to serial port');
                alert('Please connect to the SBC first');
                return;
            }
            await singleStep();
        });
    }

    // Memory Sidebar controls
    const refreshMemoryBtn = document.getElementById('refreshMemory');
    const gotoPCBtn = document.getElementById('gotoPC');
    const memoryAddressInput = document.getElementById('memoryAddress');
    const viewHexBtn = document.getElementById('viewHex');
    const viewDisasmBtn = document.getElementById('viewDisasm');

    if (viewHexBtn) {
        viewHexBtn.addEventListener('click', () => {
            switchMemoryView('hex');
        });
    }
    if (viewDisasmBtn) {
        viewDisasmBtn.addEventListener('click', () => {
            switchMemoryView('disasm');
        });
    }
    if (refreshMemoryBtn) {
        refreshMemoryBtn.addEventListener('click', async () => {
            await refreshMemoryViewer();
        });
    }
    if (gotoPCBtn) {
        gotoPCBtn.addEventListener('click', async () => {
            // Read current PC from state
            const state = await readMemoryWithHandshake(stateAddress, 16);
            if (state && state.length >= 8) {
                const pc = state[6] | (state[7] << 8);
                memoryAddressInput.value = pc.toString(16).toUpperCase();
                await refreshMemoryViewer();
            }
        });
    }

    // Info dialog close handlers
    const infoDialog = document.getElementById('infoDialog');
    const closeInfoDialog = document.getElementById('closeInfoDialog');
    const closeInfoDialogBtn = document.getElementById('closeInfoDialogBtn');

    if (closeInfoDialog) {
        closeInfoDialog.addEventListener('click', () => {
            infoDialog.close();
        });
    }

    if (closeInfoDialogBtn) {
        closeInfoDialogBtn.addEventListener('click', () => {
            infoDialog.close();
        });
    }

    // Close dialog when clicking outside
    if (infoDialog) {
        infoDialog.addEventListener('click', (e) => {
            if (e.target === infoDialog) {
                infoDialog.close();
            }
        });
    }
});

async function sendCommand(arrCommand) {
    console.log('sendCommand called with:', arrCommand);
    
    if (!port || !writer || !reader) {
        console.error('Serial port not connected');
        alert('Please connect to the SBC first');
        return;
    }
    
    // Acquire lock to prevent concurrent commands
    await acquireCommandLock();
    
    try {
        const command = arrCommand.shift();
        console.log('Processing command:', command);
        
        // Clear receive buffer before starting a new command
        if (receiveBuffer.length > 0) {
            console.log(`Clearing ${receiveBuffer.length} stale bytes from buffer:`, 
                receiveBuffer.map(b => `0x${b.toString(16).padStart(2, '0')}`));
            receiveBuffer = [];
        }
        
        // Send initial bytes (handshake)
        await sendInitialBytes();
        console.log('Waiting for initial response (1 byte)...');
        const initialResponse = await readBytes(1, 2000);  // 2 second timeout for handshake
        console.log('Initial response received:', Array.from(initialResponse).map(b => `0x${b.toString(16).padStart(2, '0')}`));

        if (!initialResponse || initialResponse.length === 0 || initialResponse[0] !== 0xcc) {
            const responseValue = initialResponse && initialResponse.length > 0 ? initialResponse[0] : 'no response';
            console.error('No response from device or unexpected response:', responseValue === 'no response' ? responseValue : `0x${responseValue.toString(16).padStart(2, '0')}`);
            console.log('Expected 0xcc, but got:', responseValue === 'no response' ? responseValue : `0x${responseValue.toString(16).padStart(2, '0')}`);
            
            // Try to flush any remaining data and retry once
            console.log('Attempting to flush serial buffer and retry...');
            try {
                // Try to read any pending data with short timeout
                const flushData = await readBytes(10, 200); // 200ms timeout for flush
                console.log('Flushed data:', Array.from(flushData).map(b => `0x${b.toString(16).padStart(2, '0')}`));
                
                // Retry the handshake
                console.log('Retrying handshake...');
                await sendInitialBytes();
                const retryResponse = await readBytes(1, 2000);
                console.log('Retry response:', Array.from(retryResponse).map(b => `0x${b.toString(16).padStart(2, '0')}`));
                
                if (!retryResponse || retryResponse.length === 0 || retryResponse[0] !== 0xcc) {
                    const retryValue = retryResponse && retryResponse.length > 0 ? retryResponse[0] : 'no response';
                    const displayValue = retryValue === 'no response' ? retryValue : `0x${retryValue.toString(16).padStart(2, '0').toUpperCase()}`;
                    alert(`SBC not responding. Expected 0xCC but got ${displayValue}.\n\nThe board may be hung. Try pressing the RESET button on the SBC.`);
                    return;
                }
                console.log('Retry successful, continuing with command');
            } catch (retryErr) {
                console.error('Retry failed:', retryErr);
                alert('Failed to communicate with SBC.\n\nThe board may be hung. Try pressing the RESET button.');
                return;
            }
        }

        console.log('Device responded correctly, executing command');

        // Send the actual command
        if (command === 'info') {
            // Read ROM header to get system info
            // ROM starts at $8000 and contains version string
            // First read can skip handshake since sendCommand already did it
            let romHeader = await readMemory(0x8000, 32, true);
            
            if (!romHeader || romHeader.length < 16) {
                alert('Failed to read system information');
                return;
            }
            
            // Second read needs its own handshake
            let stateData = await readMemory(stateAddress, 16, false);
            
            if (!stateData || stateData.length < 16) {
                // Fall back to showing just ROM info if state read fails
                stateData = new Uint8Array(16);
            }
            
            printInfoResponse(romHeader, stateData);
        } else if (command === 'getstate') {
            let state = await readMemory(stateAddress, 16, true);
            
            if (!state || state.length < 16) {
                console.error('Failed to read state data or insufficient data received');
                alert('Failed to read processor state from SBC');
                return;
            }
            
            console.log('Raw state data:', Array.from(state).map(b => toHex(b)).join(' '));
            
            const a  = state[0] + (state[1]<<8);
            const x  = state[2] + (state[3]<<8);
            const y  = state[4] + (state[5]<<8);
            const pc = state[6] + (state[7]<<8);
            const sp = state[0xa];
            const unk = state[0xb];
            const procstat = state[0xc];

            console.log('Parsed values:', { pc, a, x, y, sp, procstat });

            // Find and update input elements (try both methods)
            const pcInput = document.querySelector('input[name="pc"]') || document.getElementById('pc');
            const aInput = document.querySelector('input[name="a"]') || document.getElementById('a');
            const xInput = document.querySelector('input[name="x"]') || document.getElementById('x');
            const yInput = document.querySelector('input[name="y"]') || document.getElementById('y');
            const spInput = document.querySelector('input[name="sp"]') || document.getElementById('sp');
            const srInput = document.querySelector('input[name="sr"]') || document.getElementById('sr');

            console.log('Found input elements:', {
                pcInput: !!pcInput,
                aInput: !!aInput,
                xInput: !!xInput,
                yInput: !!yInput,
                spInput: !!spInput,
                srInput: !!srInput
            });

            if (pcInput) pcInput.value = toHex(pc);
            if (aInput) aInput.value = toHex(a);
            if (xInput) xInput.value = toHex(x);
            if (yInput) yInput.value = toHex(y);
            if (spInput) spInput.value = toHex(sp);
            if (srInput) srInput.value = formatStatusReg(toBin(procstat));

            console.log('State updated in UI');
            console.log('Final input values:', {
                pc: pcInput?.value,
                a: aInput?.value,
                x: xInput?.value,
                y: yInput?.value,
                sp: spInput?.value,
                sr: srInput?.value
            });
        } else if(command === 'write') {
            let addr = parseInt(arrCommand.shift(), 16);
            if(isNaN(addr)) {
                addr = 0;
            }
            // Skip handshake - sendCommand already did it
            await writeMemory(addr, arrCommand.map((byte) => parseInt(byte, 16)), true);
        } else if(command === 'exec') {
            let addr = parseInt(arrCommand.shift(), 16);
            
            if(isNaN(addr)) {
                addr = 0;
            }

            // Strategy: Read current CPU state to find where PC points,
            // then write a JMP instruction there to jump to our target address.
            // This avoids modifying the CPU state which can cause issues.
            
            // 1. Read current CPU state to get current PC (skip handshake - sendCommand did it)
            const currentState = await readMemory(stateAddress, 16, true);
            const currentPC = currentState[6] | (currentState[7] << 8);
            console.log(`Current PC from state: $${currentPC.toString(16).toUpperCase()}`);
            
            // 2. Write a JMP instruction at current PC to jump to our target (needs its own handshake)
            const jmpCode = [0x4C, addr & 0xff, (addr >> 8) & 0xff];
            await writeMemory(currentPC, jmpCode, false);
            console.log(`Wrote JMP $${addr.toString(16).toUpperCase()} at $${currentPC.toString(16).toUpperCase()}`);
            
            // 3. Send execute command - uses current state, jumps to our JMP, then to target
            await sendDebugCommand();
        }
    } catch (err) {
        console.error('Failed to send command:', err);
    } finally {
        // Always release the lock when done
        releaseCommandLock();
    }
}

// Make sendCommand available globally for the editor
window.sendCommand = sendCommand;
window.readMemory = readMemory;
window.writeMemory = writeMemory;
window.updateRegistersDisplay = updateRegistersDisplay;

function formatStatusReg(str) {
    // Format 8-bit binary string as NV-BDIZC (with dash after bit 5)
    if (str.length < 8) {
      return str;
    }

    const firstPart = str.substring(0, 2);   // NV
    const secondPart = str.substring(2);      // BDIZC (6 bits)
  
    return [firstPart, secondPart].join('-');
  }
  

/**
 * Parse and display system information from ROM header and CPU state
 * 
 * @param {Uint8Array} romHeader - 32 bytes from ROM start ($8000)
 * @param {Uint8Array} stateData - 16 bytes of CPU state from $7E00
 */
function printInfoResponse(romHeader, stateData) {
    const dialog = document.getElementById('infoDialog');
    const contentElement = document.getElementById('infoDialogContent');
    
    // Extract ROM header as ASCII string (look for printable chars)
    let romString = '';
    for (let i = 0; i < romHeader.length; i++) {
        const c = romHeader[i];
        if (c >= 0x20 && c <= 0x7E) {
            romString += String.fromCharCode(c);
        } else if (c === 0) {
            break; // Null terminator
        }
    }
    
    // Raw hex dump of ROM header
    const romHex = Array.from(romHeader).map(byte => toHex(byte)).join(' ');
    
    // Parse CPU state
    const pc = stateData[6] + (stateData[7] << 8);
    const sp = stateData[0xa];
    const a = stateData[0];
    const x = stateData[2];
    const y = stateData[4];
    const status = stateData[0xc];
    
    contentElement.innerHTML = `
        <table>
            <tr><td>ROM Header</td><td style="font-family: monospace;">${romString || '(no ASCII text)'}</td></tr>
            <tr><td>Program Counter</td><td>$${pc.toString(16).toUpperCase().padStart(4, '0')}</td></tr>
            <tr><td>Stack Pointer</td><td>$${sp.toString(16).toUpperCase().padStart(2, '0')}</td></tr>
            <tr><td>A Register</td><td>$${a.toString(16).toUpperCase().padStart(2, '0')}</td></tr>
            <tr><td>X Register</td><td>$${x.toString(16).toUpperCase().padStart(2, '0')}</td></tr>
            <tr><td>Y Register</td><td>$${y.toString(16).toUpperCase().padStart(2, '0')}</td></tr>
            <tr><td>Status</td><td>$${status.toString(16).toUpperCase().padStart(2, '0')} (${formatStatusReg(toBin(status))})</td></tr>
        </table>
        <div class="raw-data">ROM: ${romHex}</div>
    `;
    
    dialog.showModal();
}

function toHex(byte) {
    return `${byte.toString(16).padStart(2, '0')}`;
}

function toBin(byte) {
    return `${byte.toString(2).padStart(8, '0')}`;
}

async function readMemory(addr, dataLen, skipHandshake = false) {
    try {
        // Command 3 = READ_MEM (verified from working sxb.py)
        // Format: cmd, addrlo, addrhi, addrbank, lenlo, lenhi
        const CMD_READ_MEM = 0x03;
        const addrLo = addr & 0xff;
        const addrHi = (addr >> 8) & 0xff;
        const addrBank = (addr >> 16) & 0xff;
        const lenLo = dataLen & 0xff;
        const lenHi = (dataLen >> 8) & 0xff;
        
        console.log(`readMemory: addr=0x${addr.toString(16).padStart(6, '0')}, length=${dataLen}`);
        
        // Each command needs its own handshake sequence
        if (!skipHandshake) {
            console.log('readMemory: sending handshake');
            await writer.write(new Uint8Array([0x55, 0xaa]));
            await new Promise(resolve => setTimeout(resolve, 50));
            
            // Wait for CC acknowledgment
            const ack = await readBytes(1, 2000);
            if (!ack || ack.length === 0 || ack[0] !== 0xCC) {
                console.error('readMemory: handshake failed, got:', ack);
                return null;
            }
            console.log('readMemory: handshake OK');
        }
        
        // Send all bytes in sequence
        await writer.write(new Uint8Array([CMD_READ_MEM, addrLo, addrHi, addrBank, lenLo, lenHi]));

        console.log(`readMemory: sent command, waiting for ${dataLen} bytes...`);
        const result = await readBytes(dataLen);
        console.log(`readMemory: received ${result.length} bytes`);
        return result;
    } catch (err) {
        console.error('Failed to read memory:', err);
        return null;
    }
}

async function sendInitialBytes() {
    // Send the handshake bytes: 0x55, 0xAA
    // The SBC should respond with 0xCC
    console.log('Sending handshake: 0x55, 0xAA');
    await writer.write(new Uint8Array([0x55, 0xaa]));
    // Wait for SBC to process - USB FIFO needs time
    await new Promise(resolve => setTimeout(resolve, 100));
}

async function writeMemory(addr, data, skipHandshake = false) {
    // Command 2 = WRITE_MEM (verified from working sxb.py)
    // Format: cmd, addrlo, addrhi, addrbank, lenlo, lenhi, data...
    const CMD_WRITE_MEM = 0x02;
    const addrLo = addr & 0xff;
    const addrHi = (addr >> 8) & 0xff;
    const addrBank = (addr >> 16) & 0xff;
    const lenLo = data.length & 0xff;
    const lenHi = (data.length >> 8) & 0xff;
    
    // Each command needs its own handshake sequence
    if (!skipHandshake) {
        console.log('writeMemory: sending handshake');
        await writer.write(new Uint8Array([0x55, 0xaa]));
        await new Promise(resolve => setTimeout(resolve, 50));
        
        // Wait for CC acknowledgment
        const ack = await readBytes(1, 2000);
        if (!ack || ack.length === 0 || ack[0] !== 0xCC) {
            console.error('writeMemory: handshake failed, got:', ack);
            return false;
        }
        console.log('writeMemory: handshake OK');
    }
    
    // Send command and header
    await writer.write(new Uint8Array([CMD_WRITE_MEM, addrLo, addrHi, addrBank, lenLo, lenHi]));
    // Send data bytes
    await writer.write(new Uint8Array(data));
    // Note: Write doesn't send an acknowledgment after data
    return true;
}

async function writeMemoryCommand() {
    // Deprecated - use writeMemory directly
    await writer.write(new Uint8Array([0x01]));
}

// Removed sendInfoCommand - using GET_STATUS (0x08) inline now

async function sendDebugCommand() {
    // Command 5 = EXECUTE (verified from working sxb.py)
    // The firmware reads PC from CPU state area ($7E00) and jumps there
    // Need to do handshake first
    console.log('sendDebugCommand: sending handshake');
    await writer.write(new Uint8Array([0x55, 0xaa]));
    await new Promise(resolve => setTimeout(resolve, 50));
    
    const ack = await readBytes(1, 2000);
    if (!ack || ack.length === 0 || ack[0] !== 0xCC) {
        console.error('sendDebugCommand: handshake failed, got:', ack);
        return false;
    }
    console.log('sendDebugCommand: handshake OK, sending EXECUTE');
    
    await writer.write(new Uint8Array([0x05]));
    
    // Wait for the program to execute and any response to arrive
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Flush any response bytes that the SBC might have sent
    if (receiveBuffer.length > 0) {
        console.log(`sendDebugCommand: flushing ${receiveBuffer.length} response bytes:`, 
            receiveBuffer.map(b => '0x' + b.toString(16).padStart(2, '0')));
        receiveBuffer = [];
    }
    
    return true;
}

/**
 * Single-step execution: Execute one instruction and update display
 * Uses BRK insertion technique to stop after one instruction
 */
async function singleStep() {
    if (!port || !writer) {
        console.error('Not connected');
        return false;
    }

    // Acquire command lock to prevent concurrent operations
    await acquireCommandLock();

    const stepBtn = document.getElementById('stepButton');
    const stepStatus = document.getElementById('stepStatus');
    const stateAddress = 0x7E00;
    const stubAddress = 0x0300;  // RAM location for debug stub
    
    try {
        if (stepBtn) stepBtn.disabled = true;
        if (stepStatus) stepStatus.textContent = 'Stepping...';
        
        receiveBuffer = [];
        
        // 1. Read current CPU state
        console.log('Step 1: Reading CPU state');
        const state = await readMemory(stateAddress, 16);
        if (!state || state.length < 16) {
            throw new Error('Failed to read CPU state');
        }
        
        const pc = state[6] | (state[7] << 8);
        console.log(`Step 2: Current PC = $${pc.toString(16).padStart(4, '0')}`);
        
        // 2. Read instruction at PC
        console.log('Step 3: Reading instruction at PC');
        const instruction = await readMemory(pc, 3);
        if (!instruction || instruction.length === 0) {
            throw new Error('Failed to read instruction at PC');
        }
        
        console.log(`Step 4: Read bytes: ${Array.from(instruction).map(b => b.toString(16).padStart(2, '0')).join(' ')}`);
        
        const opcode = instruction[0];
        const instrLength = window.getInstructionLength ? 
            window.getInstructionLength(opcode) : 1;
        console.log(`Step 5: Opcode=$${opcode.toString(16).padStart(2, '0')}, length=${instrLength}`);
        
        // 3. Build debug stub in RAM:
        //    $0300-$0302: The instruction to execute
        //    $0303-$0305: JMP $81A9 (back to monitor loop)
        console.log('Step 6: Writing debug stub to RAM');
        const stubCode = [
            ...instruction.slice(0, instrLength),  // The instruction
            0x4C, 0xA9, 0x81                       // JMP $81A9 (monitor loop)
        ];
        // Pad with NOPs if instruction is less than 3 bytes
        while (stubCode.length < 6) {
            stubCode.splice(instrLength, 0, 0xEA);  // Insert NOP after instruction
        }
        console.log(`Step 7: Stub code: ${stubCode.map(b => b.toString(16).padStart(2, '0')).join(' ')}`);
        await writeMemory(stubAddress, stubCode);
        
        // 4. Update PC in CPU state to point to stub
        console.log('Step 8: Setting PC to debug stub');
        const pcBytes = [stubAddress & 0xFF, (stubAddress >> 8) & 0xFF];
        await writeMemory(stateAddress + 6, pcBytes);  // Only write PC bytes at offset 6
        
        // VERIFICATION: Read back stub to confirm it was written
        const verifyStub = await readMemory(stubAddress, 6);
        console.log(`Step 8a: Verify stub at $0300: ${Array.from(verifyStub).map(b => b.toString(16).padStart(2, '0')).join(' ')}`);
        
        // VERIFICATION: Read back CPU state to confirm PC was set
        const verifyCpuState = await readMemory(stateAddress, 16);
        const verifyPC = verifyCpuState[6] | (verifyCpuState[7] << 8);
        console.log(`Step 8b: Verify PC set to: $${verifyPC.toString(16).padStart(4, '0')}`);
        console.log(`Step 8c: Verify A before execute: $${verifyCpuState[0].toString(16).padStart(2, '0')}`);
        
        // 5. Execute the stub
        console.log('Step 9: Executing instruction via stub');
        await sendDebugCommand();
        
        // 6. Wait for execution to complete and return to monitor
        console.log('Step 10: Waiting for monitor to regain control...');
        await new Promise(resolve => setTimeout(resolve, 100));
        receiveBuffer = [];
        
        // 7. Read updated CPU state
        console.log('Step 11: Reading updated CPU state');
        const newState = await readMemory(stateAddress, 16);
        if (!newState || newState.length < 16) {
            throw new Error('Failed to read updated CPU state');
        }
        
        console.log(`Step 11 result: Raw state = ${Array.from(newState).map(b => b.toString(16).padStart(2, '0')).join(' ')}`);
        console.log(`Step 11 result: A=${newState[0].toString(16).padStart(2, '0')}, X=${newState[2].toString(16).padStart(2, '0')}, Y=${newState[4].toString(16).padStart(2, '0')}`);
        
        const newPc = newState[6] | (newState[7] << 8);
        
        // The PC will be at $81A9 (monitor loop), calculate actual PC after instruction
        const expectedPc = (pc + instrLength) & 0xFFFF;
        console.log(`Step complete: PC was $${pc.toString(16).padStart(4, '0')}, ` +
                    `expected $${expectedPc.toString(16).padStart(4, '0')}, ` +
                    `monitor at $${newPc.toString(16).padStart(4, '0')}`);
        
        // Always correct the PC to expected value
        // The stub always returns to monitor ($81A9), but we want PC to point to next instruction
        const correctedPcBytes = [expectedPc & 0xFF, (expectedPc >> 8) & 0xFF];
        await writeMemory(stateAddress + 6, correctedPcBytes);  // Only write PC bytes
        console.log(`PC corrected to $${expectedPc.toString(16).padStart(4, '0')}`);
        
        // Update PC in our state copy for display
        newState[6] = expectedPc & 0xFF;
        newState[7] = (expectedPc >> 8) & 0xFF;
        
        // Update register display with corrected state
        updateRegistersDisplay(newState);
        
        if (stepStatus) {
            stepStatus.textContent = `Stepped: PC=$${expectedPc.toString(16).padStart(4, '0').toUpperCase()}`;
        }
        
        return true;
        
    } catch (error) {
        console.error('Single step error:', error);
        if (stepStatus) {
            stepStatus.textContent = `Error: ${error.message}`;
        }
        return false;
    } finally {
        releaseCommandLock();
        if (stepBtn) stepBtn.disabled = false;
    }
}

/**
 * Update register display fields with CPU state
 * @param {Uint8Array} state - 16 bytes from $7E00
 */
function updateRegistersDisplay(state) {
    if (!state || state.length < 16) return;
    
    // Parse registers from state
    const a = state[0];
    const x = state[2];
    const y = state[4];
    const pc = state[6] | (state[7] << 8);
    const sr = state[9];
    const sp = state[10];
    
    // Update input fields
    const pcInput = document.getElementById('pc');
    const aInput = document.getElementById('a');
    const xInput = document.getElementById('x');
    const yInput = document.getElementById('y');
    const spInput = document.getElementById('sp');
    const srInput = document.getElementById('sr');
    
    if (pcInput) pcInput.value = pc.toString(16).padStart(4, '0').toUpperCase();
    if (aInput) aInput.value = a.toString(16).padStart(2, '0').toUpperCase();
    if (xInput) xInput.value = x.toString(16).padStart(2, '0').toUpperCase();
    if (yInput) yInput.value = y.toString(16).padStart(2, '0').toUpperCase();
    if (spInput) spInput.value = sp.toString(16).padStart(2, '0').toUpperCase();
    if (srInput) {
        // Show status register in binary for flag visibility
        const binary = sr.toString(2).padStart(8, '0');
        srInput.value = `${sr.toString(16).padStart(2, '0').toUpperCase()} (${binary})`;
    }
}

async function readBytes(length, timeout = 5000) {
    console.log(`readBytes: expecting ${length} bytes (timeout: ${timeout}ms), buffer has ${receiveBuffer.length}`);

    if (length <= 0) {
        return new Uint8Array(0);
    }

    const deadline = Date.now() + timeout;
    
    // Wait for enough bytes in the buffer
    while (receiveBuffer.length < length) {
        if (Date.now() > deadline) {
            console.log(`readBytes: timeout, got ${receiveBuffer.length} of ${length} bytes`);
            break;
        }
        // Wait a bit for more data
        await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    // Take bytes from buffer
    const count = Math.min(length, receiveBuffer.length);
    const result = new Uint8Array(receiveBuffer.splice(0, count));
    
    console.log(`readBytes: returning ${result.length} bytes`);
    return result;
}

// ============================================================================
// Memory Viewer Functions
// ============================================================================

// Current view mode: 'hex' or 'disasm'
let memoryViewMode = 'hex';
// Cache of last read memory data for view switching
let memoryViewData = null;
let memoryViewAddress = 0;

/**
 * Read memory with its own handshake - for standalone operations
 * Waits for command lock with timeout
 */
async function readMemoryWithHandshake(addr, length) {
    if (!port || !writer) {
        console.error('Not connected');
        return null;
    }
    
    // Wait for lock with timeout (5 seconds max)
    const lockTimeout = 5000;
    const lockStart = Date.now();
    
    while (!tryAcquireCommandLock()) {
        if (Date.now() - lockStart > lockTimeout) {
            console.error('Timeout waiting for command lock');
            return null;
        }
        console.log('Waiting for command lock...');
        // Wait a bit before retrying
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    try {
        return await readMemory(addr, length, false);
    } finally {
        releaseCommandLock();
    }
}

/**
 * Refresh the memory viewer display
 */
async function refreshMemoryViewer() {
    const addressInput = document.getElementById('memoryAddress');
    const sizeSelect = document.getElementById('memorySize');
    const viewer = document.getElementById('memoryViewer');
    
    if (!port || !writer) {
        viewer.innerHTML = '<div class="memory-placeholder">Not connected to SBC</div>';
        return;
    }
    
    const address = parseInt(addressInput.value, 16) || 0;
    const size = parseInt(sizeSelect.value) || 256;
    
    viewer.innerHTML = '<div class="memory-placeholder">Reading memory...</div>';
    
    try {
        const data = await readMemoryWithHandshake(address, size);
        
        if (!data || data.length === 0) {
            viewer.innerHTML = '<div class="memory-placeholder">Failed to read memory</div>';
            return;
        }
        
        // Cache data for view switching
        memoryViewData = data;
        memoryViewAddress = address;
        
        // Render based on current view mode
        if (memoryViewMode === 'disasm') {
            renderDisassemblyView(viewer, address, data);
        } else {
            renderMemoryViewer(viewer, address, data);
        }
    } catch (err) {
        console.error('Failed to read memory:', err);
        viewer.innerHTML = `<div class="memory-placeholder">Error: ${err.message}</div>`;
    }
}

/**
 * Switch memory view mode without re-reading memory
 */
function switchMemoryView(mode) {
    memoryViewMode = mode;
    const viewer = document.getElementById('memoryViewer');
    
    // Update toggle button states
    document.getElementById('viewHex').classList.toggle('active', mode === 'hex');
    document.getElementById('viewDisasm').classList.toggle('active', mode === 'disasm');
    
    // Re-render if we have cached data
    if (memoryViewData && memoryViewData.length > 0) {
        if (mode === 'disasm') {
            renderDisassemblyView(viewer, memoryViewAddress, memoryViewData);
        } else {
            renderMemoryViewer(viewer, memoryViewAddress, memoryViewData);
        }
    }
}

/**
 * Render memory data as disassembly
 */
function renderDisassemblyView(container, startAddress, data) {
    // Use the disassembler
    const instructions = window.disassembleBlock(data, startAddress);
    
    let html = '<div class="disasm-view">';
    
    // Header row
    html += '<div class="disasm-header-row">';
    html += '<span class="disasm-address">Address</span>';
    html += '<span class="disasm-bytes">Bytes</span>';
    html += '<span class="disasm-mnemonic">Mnemonic</span>';
    html += '<span class="disasm-operand">Operand</span>';
    html += '</div>';
    
    // Get current PC for highlighting
    const pcInput = document.getElementById('pc');
    const currentPC = pcInput ? parseInt(pcInput.value, 16) : -1;
    
    for (const instr of instructions) {
        const isCurrentPC = instr.address === currentPC;
        const rowClass = isCurrentPC ? 'disasm-row current-pc' : 'disasm-row';
        
        html += `<div class="${rowClass}">`;
        
        // Address column
        html += `<span class="disasm-address">$${window.hex16(instr.address)}</span>`;
        
        // Bytes column
        const bytesStr = instr.bytes.map(b => window.hex8(b)).join(' ');
        html += `<span class="disasm-bytes">${bytesStr}</span>`;
        
        // Mnemonic column - color based on instruction type
        let mnemonicClass = 'disasm-mnemonic';
        if (window.isBranchOrJump(instr.mnemonic)) {
            mnemonicClass += ' branch';
        } else if (window.isLoadStore(instr.mnemonic)) {
            mnemonicClass += ' loadstore';
        } else if (instr.isData) {
            mnemonicClass += ' data';
        }
        html += `<span class="${mnemonicClass}">${instr.mnemonic}</span>`;
        
        // Operand column
        html += `<span class="disasm-operand">${instr.operand || ''}</span>`;
        
        html += '</div>';
    }
    
    html += '</div>';
    container.innerHTML = html;
}

/**
 * Render memory data as hex dump
 */
function renderMemoryViewer(container, startAddress, data) {
    const bytesPerRow = 16;
    let html = '';
    
    // Header row
    html += '<div class="memory-header-row">';
    html += '<span class="memory-address">Addr</span>';
    html += '<span class="memory-hex">';
    for (let i = 0; i < bytesPerRow; i++) {
        if (i === 8) html += '<span class="memory-hex-separator"></span>';
        html += `<span>${i.toString(16).toUpperCase().padStart(2, '0')}</span>`;
    }
    html += '</span>';
    html += '<span class="memory-ascii">ASCII</span>';
    html += '</div>';
    
    // Data rows
    for (let row = 0; row < data.length; row += bytesPerRow) {
        const rowAddress = startAddress + row;
        html += '<div class="memory-row">';
        
        // Address column
        html += `<span class="memory-address">$${rowAddress.toString(16).toUpperCase().padStart(4, '0')}</span>`;
        
        // Hex bytes
        html += '<span class="memory-hex">';
        for (let col = 0; col < bytesPerRow; col++) {
            if (col === 8) html += '<span class="memory-hex-separator"></span>';
            
            const byteIndex = row + col;
            if (byteIndex < data.length) {
                const byte = data[byteIndex];
                const byteHex = byte.toString(16).toUpperCase().padStart(2, '0');
                const zeroClass = byte === 0 ? ' zero' : '';
                html += `<span class="memory-byte${zeroClass}" data-addr="${rowAddress + col}">${byteHex}</span>`;
            } else {
                html += '<span class="memory-byte">  </span>';
            }
        }
        html += '</span>';
        
        // ASCII column
        html += '<span class="memory-ascii">';
        for (let col = 0; col < bytesPerRow; col++) {
            const byteIndex = row + col;
            if (byteIndex < data.length) {
                const byte = data[byteIndex];
                // Printable ASCII range: 0x20 to 0x7E
                if (byte >= 0x20 && byte <= 0x7E) {
                    const char = String.fromCharCode(byte);
                    // Escape HTML special characters
                    const safeChar = char.replace(/[<>&"']/g, c => ({
                        '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;'
                    })[c]);
                    html += `<span class="memory-ascii-char">${safeChar}</span>`;
                } else {
                    html += '<span class="memory-ascii-char non-printable">.</span>';
                }
            }
        }
        html += '</span>';
        
        html += '</div>';
    }
    
    container.innerHTML = html;
}

// Make refreshMemoryViewer available globally
window.refreshMemoryViewer = refreshMemoryViewer;
