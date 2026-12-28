"""Run the *official host build*, never fabricated UCI output. Usage: python3 tests/uci_smoke.py /path/to/stockfish"""
import queue
import threading
import subprocess
import sys
import time

p = subprocess.Popen([sys.argv[1]], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                     stderr=subprocess.STDOUT, text=True, bufsize=1)
output = queue.Queue()
def read_output():
    for line in p.stdout:
        output.put(line.strip())
threading.Thread(target=read_output, daemon=True).start()

def send(command):
    p.stdin.write(command + '\n')
    p.stdin.flush()

def until(predicate, timeout=20):
    lines = []
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        try:
            line = output.get(timeout=max(0, end-time.monotonic()))
        except queue.Empty:
            break
        if not line:
            if p.poll() is not None:
                break
            continue
        lines.append(line)
        if 'ERROR:' in line or 'Failed to load' in line:
            raise AssertionError('Engine error: ' + line)
        if predicate(line):
            return lines
    raise AssertionError('UCI timeout: ' + repr(lines[-8:]))

try:
    send('uci')
    assert any('Stockfish' in x for x in until(lambda x: x == 'uciok'))
    send('isready')
    until(lambda x: x == 'readyok')
    send('ucinewgame')
    send('setoption name MultiPV value 2')
    send('position startpos')
    send('go depth 4')
    lines = until(lambda x: x.startswith('bestmove '))
    assert any('NNUE evaluation using' in x for x in lines), 'NNUE did not load'
    assert any(x.startswith('info ') and ' score ' in x and ' pv ' in x for x in lines)
    assert lines[-1].split()[1] != '(none)'
    send('position fen 7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    send('go depth 4')
    assert until(lambda x: x.startswith('bestmove '))[-1] == 'bestmove (none)'
    send('position startpos')
    send('go infinite')
    until(lambda x: x.startswith('info ') and ' depth ' in x)
    send('stop')
    until(lambda x: x.startswith('bestmove '))
    print('Official Stockfish UCI / NNUE / MultiPV / FEN / stop: PASS')
finally:
    if p.poll() is None:
        send('quit')
        try:
            p.wait(timeout=3)
        except subprocess.TimeoutExpired:
            p.kill()
