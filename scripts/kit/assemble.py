import sys
from pathlib import Path
K=Path(__file__).parent
def assemble(doc, domain_file, out):
    kit=(K/"gatekit.txt").read_text(encoding="utf-8"); dom=Path(domain_file).read_text(encoding="utf-8")
    Path(out).write_text('#!/usr/bin/env python3\n"""'+doc+'"""\n'+kit+"\n"+dom,encoding="utf-8")
def assemble_tests(header_file, body_file, out):
    h=Path(header_file).read_text(encoding="utf-8"); kt=(K/"kittests.txt").read_text(encoding="utf-8"); b=Path(body_file).read_text(encoding="utf-8")
    Path(out).write_text(h+"\n"+kt+"\n"+b,encoding="utf-8")
if __name__=="__main__":
    if sys.argv[1]=="gate": assemble(sys.argv[2],sys.argv[3],sys.argv[4])
    else: assemble_tests(sys.argv[2],sys.argv[3],sys.argv[4])
