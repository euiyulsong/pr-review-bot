# PR Review Bot

GitHub Actions 기반의 규칙형 PR 리뷰 봇입니다. Orca 워크스페이스에 프로젝트로 연결해서 개발하고, 이벤트가 발생하면 PR에 리뷰를 남깁니다.

## 동작 방식

| 이벤트 | 트리거 조건 | 결과 |
|---|---|---|
| PR 생성 | `pull_request: opened` | 리뷰 1건 (COMMENT) |
| 새 커밋 push | `pull_request: synchronize` | 리뷰 1건 (재검사) |
| `/review` 댓글 | `issue_comment: created` + 본문이 `/review`로 시작 | 리뷰 1건 |
| 리뷰어 요청 | `pull_request: review_requested` | 리뷰 1건 |

검사 항목 (추가된 줄 기준):

- `error` 하드코딩된 시크릿 (`AKIA…`, `password = "…"` 등)
- `error` `eval(` / `new Function(`
- `warning` `console.log` / `debugger` / `print(` 디버그 출력
- `info` `TODO` / `FIXME`
- 소스 파일을 바꿨는데 테스트 파일이 없음 (노트)
- 변경 라인 400줄 초과 (노트)

봇은 `COMMENT` 리뷰만 남깁니다. 승인이나 변경 요청은 하지 않으므로 병합 게이트에는 영향을 주지 않습니다.

## 구조

```
.github/workflows/pr-review-bot.yml   # 트리거 + 실행
review-bot/review.mjs                 # 규칙 검사 + 리뷰 게시 (의존성 없음)
review-bot/review.test.mjs            # 단위 테스트 (node --test)
```

## 로컬 테스트

```bash
node --test review-bot/review.test.mjs
```

## 테스트 결과

[docs/TEST-REPORT.md](docs/TEST-REPORT.md) 에 이벤트별 PR 링크, 실행 로그, 스크린샷을 정리했습니다.
