# PR Review Bot — 이벤트 테스트 리포트

테스트 일시: 2026-12-09 (UTC 11:32 ~ 11:38)
대상 저장소: [euiyulsong/pr-review-bot](https://github.com/euiyulsong/pr-review-bot)
구현: GitHub Actions 워크플로(`.github/workflows/pr-review-bot.yml`) + 규칙 기반 검사(`review-bot/review.mjs`)

## 1. 단위 테스트

```
$ node --test review-bot/review.test.mjs
ℹ tests 6
ℹ pass 6
ℹ fail 0
```

## 2. 이벤트별 테스트 결과

| # | 이벤트 | 시나리오 | PR | 실행 | 결과 |
|---|---|---|---|---|---|
| 1 | `pull_request: opened` | 시크릿·eval·console.log·TODO가 있고 테스트 없음 | [#1](https://github.com/euiyulsong/pr-review-bot/pull/1) | [run 48292485458](https://github.com/euiyulsong/pr-review-bot/actions/runs/48292485458) | ✅ 리뷰 1건, 인라인 3건. 시크릿 **미탐지** (아래 버그 참고) |
| 2 | `pull_request: opened` (봇 수정 후) | 버그 수정 PR 자체 검사 | [#2](https://github.com/euiyulsong/pr-review-bot/pull/2) | [run 48292744112](https://github.com/euiyulsong/pr-review-bot/actions/runs/48292744112) | ✅ 리뷰 1건 (검사 대상 코드 없음, 0건) |
| 3 | `pull_request: synchronize` (push) | #1에 테스트 추가, eval 제거 | #1 | [run 48292945799](https://github.com/euiyulsong/pr-review-bot/actions/runs/48292945799) | ✅ 리뷰 2번째 생성. eval 지적 사라짐, "테스트 없음" 노트 사라짐, 시크릿 1건 탐지 |
| 4 | `issue_comment: created` (`/review`) | #1에 `/review` 댓글 | #1 | [run 48293096961](https://github.com/euiyulsong/pr-review-bot/actions/runs/48293096961) | ✅ 리뷰 3번째 생성, 인라인 3건 |
| 5 | `pull_request: opened` (문제 없음) | 깨끗한 코드 + 테스트 | [#3](https://github.com/euiyulsong/pr-review-bot/pull/3) | [run 48293275101](https://github.com/euiyulsong/pr-review-bot/actions/runs/48293275101) | ✅ "No issues found" 리뷰 1건 |
| 6 | `issue_comment: created` (일반 댓글) | #3에 `/review` 없는 댓글 | #3 | [run 48293403665](https://github.com/euiyulsong/pr-review-bot/actions/runs/48293403665) | ✅ job `skipped`, 리뷰 추가 없음 (오작동 없음) |

최종 리뷰 수: #1 = 3건(인라인 9건 누적), #2 = 1건, #3 = 1건.

## 3. 발견한 버그와 수정

- **증상**: 시험 #1에서 `const stripeKey = "sk_live_..."` 가 시크릿으로 탐지되지 않음.
- **원인**: 시크릿 규칙이 `api_key`, `token` 등 고정된 키 이름만 봤고, Stripe 형식(`sk_live_…`)을 보지 않았음.
- **수정**: [PR #2](https://github.com/euiyulsong/pr-review-bot/pull/2) 에서 `sk_live_`/`sk_test_` 패턴과 `*Key`/`*Password` 같은 camelCase 이름을 추가하고 회귀 테스트를 넣음. 병합 후 시험 #3에서 탐지 확인.

## 4. 알려진 한계

- 규칙 기반이라 의미 있는 코드 리뷰(설계, 로직 오류)는 하지 않습니다. 필요하면 LLM 호출 단계를 추가할 수 있습니다.
- `pull_request` 실행은 PR 머지 커밋의 `review-bot/` 코드를 사용합니다. 즉, PR이 봇 코드를 바꾸면 그 PR 검사에 바뀐 코드가 쓰입니다. 개인 테스트 저장소에서는 괜찮지만, 신뢰할 수 없는 기여가 있는 저장소라면 기본 브랜치의 봇 코드를 쓰도록 바꿔야 합니다.
- 봇은 `COMMENT` 리뷰만 남깁니다. 승인이나 변경 요청을 하지 않으므로 병합을 막지 않습니다.

## 5. Orca 연동

- Orca 1.4.301(Linux 버전, Ubuntu WSL에서 실행) 에 `pr-review-bot` 저장소를 프로젝트로 등록했습니다 (`orca-ide repo add`).
- PR #1, #2, #3 을 워크스페이스 참조로 연결했습니다 (`orca-ide reference add`).
- Orca의 GitHub 이벤트 봇(`orca-ide automations create --on "github.pr_opened ..."`)은 Orca GitHub App이 이 저장소에 설치되어 있고 Orca에서 봇 생성이 승인되어야 동작합니다. 이 부분은 아직 하지 않았습니다.

## 6. 스크린샷

아직 없습니다. GitHub의 PR과 Actions 화면은 저장소가 비공개라 로그인이 필요합니다. 브라우저 자동화로 캡처하려면 저장소를 공개로 바꾸거나, 로그인 세션을 한 번 만들어 주셔야 합니다.
