"""모든 테스트를 차례로 돌리고 요약한다.  사용: python run_all.py [test_이름 ...]"""
import os, re, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
# 일부 테스트는 종료 코드 대신 출력으로 결과를 알린다
BAD = re.compile(r"^(FAIL|BAD)\b|\bFAILED\b|\bBAD\b|Traceback|^errors \[.+\]", re.M)

def main():
    names = sys.argv[1:] or sorted(f[:-3] for f in os.listdir(HERE) if f.startswith("test_") and f.endswith(".py"))
    failed = []
    for n in names:
        t = time.time()
        try:
            r = subprocess.run([sys.executable, n + ".py"], cwd=HERE, capture_output=True, text=True, timeout=900)
            out = r.stdout + r.stderr
            ok = r.returncode == 0 and not BAD.search(out)
        except subprocess.TimeoutExpired:
            out, ok = "timeout", False
        last = [l for l in out.strip().splitlines() if l.strip()][-1:] or [""]
        print(f"{'ok  ' if ok else 'FAIL'} {n:<16} {time.time() - t:5.1f}s  {last[0][:90]}", flush=True)
        if not ok:
            failed.append(n)
            print("\n".join("     | " + l for l in out.strip().splitlines()[-25:]))
    print(f"\n{len(names) - len(failed)}/{len(names)} 통과" + (f" · 실패: {', '.join(failed)}" if failed else ""))
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()
