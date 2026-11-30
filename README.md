# 기림목장 홈페이지

체험 예약 신청을 받는 목장 홈페이지와 사장님용 관리 페이지입니다. 명세는 [SPEC.md](SPEC.md)에 있습니다.

- 공개 페이지: 메인(공지, 오시는 길, 프로그램과 가격, 목장 소개), `/reserve/[id]` 예약 신청, `/cancel/[token]` 예약 취소, `/kit/[slug]` 셀프 키트 안내
- 관리 페이지: `/admin` (Payload CMS, 한국어)
- 스택: Next.js 16 App Router, Payload CMS 3, PostgreSQL, TypeScript, pnpm

## 로컬 실행

Node 22.23 이상(22.x) 또는 24.22 이상, pnpm 10, Docker가 필요합니다.

```bash
cp .env.example .env            # PAYLOAD_SECRET에 openssl rand -hex 32 값을 넣습니다
docker compose up -d            # PostgreSQL (girim, 테스트용 girim_test DB)
pnpm install
pnpm seed                       # 예시 데이터 (빈 DB에서만 실행됩니다)
pnpm dev                        # http://localhost:3000, 관리 페이지는 /admin
```

`/admin`에 처음 들어가면 관리자 계정을 만드는 화면이 나옵니다. 개발 모드에서는 스키마가 DB에 자동으로 반영됩니다.

메일 키(`RESEND_API_KEY`)가 없으면 메일 내용 전체가 `pnpm dev`를 띄운 터미널에 출력됩니다. 취소 링크도 거기서 열 수 있습니다.

### 시드 데이터

`pnpm seed`는 프로그램 2개(강사 1, 셀프 1), 예약 가능 시간 8개, 휴무일 1개, 키트 1개(`/kit/feed-kit`)와 사이트 설정을 넣습니다. 이름과 값에는 모두 `(예시)`가 붙어 있습니다. 실제 체험 목록, 가격, 전화번호는 사장님 확인 뒤 관리 페이지에서 바꿉니다.

## 테스트와 검사

```bash
pnpm test        # vitest. girim_test DB의 표를 비우고 씁니다 (docker compose up 필요)
pnpm typecheck
pnpm build
```

테스트 항목: 정원 동시 신청(10명이 동시에 신청해도 정원 5명까지만 받음), 지난 시간·휴무일·숨긴 프로그램 거부, 서버 재검증, 취소 토큰, 리마인드 중복 방지(동시 호출 포함), 리마인드 API 비밀 키, 비로그인 예약 조회·생성 차단.

## 환경 변수

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `DATABASE_URL` | 예 | PostgreSQL 연결 문자열 |
| `PAYLOAD_SECRET` | 예 | 32자 이상 임의 문자열 |
| `SERVER_URL` | 예 | 사이트 주소. 메일 속 링크와 사진 주소의 기준입니다. 서버가 실행될 때 읽으므로 바꾼 뒤 재시작만 하면 됩니다 |
| `CRON_SECRET` | 운영 | 리마인드 API 호출 키. 비어 있으면 API가 항상 401을 돌려줍니다 |
| `RESEND_API_KEY`, `EMAIL_FROM` | 운영 | Resend 메일. 키가 없으면 콘솔에 출력합니다. `EMAIL_FROM`은 Resend에서 인증한 도메인 주소 |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | 운영 | Cloudflare Turnstile. 비밀 키가 없으면 개발 모드에서만 검사를 건너뛰고, 운영에서는 신청을 거부합니다 |
| `KAKAO_MAP_KEY` | 선택 | 카카오맵 JavaScript 키. 없으면 주소와 카카오맵 검색 링크만 보여 줍니다. 키를 쓸 도메인을 카카오 개발자 콘솔에 등록해야 합니다 |
| `TEST_DATABASE_URL` | 테스트 | `pnpm test`가 쓰는 DB (기본 `girim_test`) |

## 배포

운영(`NODE_ENV=production`)에서는 서버가 뜰 때 `src/migrations`의 마이그레이션을 적용합니다. 컬렉션 필드를 바꾸면 `pnpm payload migrate:create <이름>`으로 마이그레이션을 만들어 함께 커밋합니다.

업로드한 사진은 컨테이너의 `/app/media`에 저장됩니다. 재배포 뒤에도 남도록 볼륨을 붙여야 합니다.

### Docker VPS

```bash
cp .env.example .env    # 운영 값과 POSTGRES_PASSWORD, APP_PORT(기본 3000)를 넣습니다
docker compose -f docker-compose.prod.yml up -d --build
# 사이트를 공개하기 전에 사장님 계정부터 만듭니다. /admin의 '첫 관리자 만들기' 화면이 누구에게나 열려 있지 않도록
docker compose -f docker-compose.prod.yml run --rm -e ADMIN_EMAIL=사장님@메일 -e ADMIN_PASSWORD='12자 이상' tools pnpm create-admin
docker compose -f docker-compose.prod.yml run --rm tools pnpm seed   # 처음 한 번, 예시 데이터가 필요할 때만
```

`docker-compose.prod.yml`은 앱, PostgreSQL, 사진 볼륨을 함께 띄웁니다. 앱 포트는 `127.0.0.1`에만 열리므로 앞단의 Caddy, Nginx, Apache가 프록시하고 HTTPS를 처리합니다.

### Railway

1. 프로젝트에 PostgreSQL을 추가하고, 이 저장소를 서비스로 연결합니다. 저장소의 `Dockerfile`로 빌드됩니다.
2. 서비스 변수에 위 환경 변수를 넣습니다. `DATABASE_URL`은 `${{Postgres.DATABASE_URL}}`로 참조합니다.
3. 서비스에 볼륨을 만들어 `/app/media`에 마운트합니다.
4. 도메인을 연결하고 `SERVER_URL`을 그 주소로 맞춥니다.
5. 공개 전에 관리자 계정을 만듭니다: 로컬에서 운영 `DATABASE_URL`과 `ADMIN_EMAIL`, `ADMIN_PASSWORD`를 주고 `pnpm create-admin`.

## 리마인드 cron

하루 한 번, 내일 체험이 있는 확정 예약에 리마인드 메일을 보냅니다. 같은 예약에는 한 번만 보냅니다(`remindedAt`).

```bash
curl -X POST https://<도메인>/api/cron/reminders -H "Authorization: Bearer $CRON_SECRET"
# {"day":"2026-12-02","sent":3,"failed":0}
```

- Railway: Cron 서비스를 하나 더 만들고, 위 `curl`을 `0 1 * * *`(UTC 01:00 = 한국 10:00)에 실행합니다.
- VPS: `crontab -e`에 `0 10 * * * curl -fsS -X POST https://<도메인>/api/cron/reminders -H "Authorization: Bearer <키>"` (서버 시간대가 KST일 때)

"내일"은 한국 시간 기준이고, 휴무일에는 보내지 않습니다. 발송에 실패한 예약은 표시가 풀려서 다시 실행하면 그 예약만 다시 보냅니다(응답의 `failed`가 0이 아니면 한 번 더 호출). 리마인드를 보낸 뒤 확정된 예약은 다음 실행에서 빠집니다.

## 사장님이 관리 페이지에서 하는 일

- 대시보드 맨 위에 확정을 기다리는 신청 건수가 보이고, 누르면 그 목록이 체험 일시순으로 열립니다.
- 예약: 목록은 체험 일시순이고 이름, 전화, 이메일, 회사명으로 찾습니다. 상태를 확정·거절·취소로 바꾸면 고객에게 메일이 갑니다. 노쇼 표시, 단체 예약금 입금 확인. 같은 전화번호로 노쇼가 있었으면 `노쇼 이력`에 횟수가 보입니다. 상태는 명세의 순서대로만 바뀝니다(신청 → 확정·거절·취소, 확정 → 취소·노쇼). 고객은 메일 링크로 취소합니다.
- 예약 가능 시간: 정원을 비우면 프로그램 정원을 쓰고, 0이면 마감입니다. 신청·확정된 예약이 있는 시간은 옮길 수 없고, 예약 기록이 있는 시간은 지울 수 없습니다(정원 0으로 마감).
- 휴무일: 신청·확정된 예약이 있는 날은 휴무일로 정할 수 없습니다. 예약을 거절하거나 취소해 고객에게 메일이 간 뒤 정합니다.
- 프로그램(강사 체험은 정원 필수, 시간이 있는 프로그램은 지우지 않고 노출을 끕니다), 셀프 키트 안내, 사이트 설정(공지 배너, 소개 글, 전화, 주소, 알림 메일, 단체 기준 인원, 예약금 계좌).
- 키트 QR 코드는 `https://<도메인>/kit/<주소>`로 만듭니다.

## 사진

지금 화면의 사진은 Wikimedia Commons에서 고른 임시 사진이고, 출처는 `/credits.html`에 있습니다. 목장 사진을 찍으면 바꿉니다: 메인 맨 위(목장 전경), 오시는 길(입구나 주차장), 목장 소개 3장(동물과 체험 장면)은 `public/assets/img`의 파일을, 프로그램과 키트 사진은 관리 페이지에서 바꿉니다.
