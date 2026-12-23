"""Build a self-contained offline map."""
from pathlib import Path
import re,sys
root=Path(__file__).resolve().parents[1]
s=(root/'index.html').read_text()
s=re.sub('<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text()+'\n</script>',s)
s=s.replace('<link rel="stylesheet" href="src/style.css">','<style>'+(root/'src/style.css').read_text()+'</style>')
Path(sys.argv[1]).write_text(s)
