# 대출비서 Pro MVP

첨부된 화면 디자인을 기준으로 만든 동작형 MVP입니다.

## 포함 기능
- 최근 상담 고객 목록 조회
- 대출 상품 8종 조회/선택
- 권리분석 입력값 기반 대출 가능액 계산
- 월 상환액(원리금균등) 산출
- 분석 결과 저장 및 최근 분석 조회 API
- PDF 업로드(클릭/드래그) + Python JSON 파싱 자동입력

## 실행 방법
```bash
node server.js
```

브라우저에서 `http://localhost:3000` 접속.

### Python 파서 준비(최초 1회)
```bash
python3 -m pip install -r python/requirements.txt
```

## 리포트 엔진 테스트
```bash
node tests/run_report_engine_tests.js
```

- fixture: `tests/fixtures/normal_case.json`, `tests/fixtures/high_debt_case.json`
- snapshot: `tests/snapshots/master_report_normal.txt`

## 주요 API
- `GET /api/health`
- `GET /api/customers`
- `POST /api/customers`
- `GET /api/products`
- `POST /api/analyze`
- `POST /api/parse-pdf` (pdfText 기반 권리분석 JSON 파싱)
- `GET /api/consultations`

## 계산 기준(현재 MVP)
- 상품별 LTV/DTI/최대기간/기본금리 정책 적용
- 지역분류(A/B/C)에 따라 금리 가산
- 한도 = `min(LTV한도, DTI기반한도, 보유주택규칙한도)`

정교한 심사 규칙(DSR, 소득종류별 인정비율, 정책금융 예외)은 다음 단계에서 확장 가능.

## Cloudtype 배포 준비 (Dockerfile 기준)

이 저장소는 Cloudtype Docker 배포 기준으로 준비되어 있습니다.

- 배포 스펙: `.cloudtype/app.yaml`
- 런타임 이미지: `Dockerfile`
- 제외 파일: `.dockerignore` (`data/`, `work/` 등)

### 1) Cloudtype에서 배포
1. GitHub 저장소 연결
2. Cloudtype에서 `Dockerfile` 앱으로 배포
3. 포트 `3000` 사용
4. 헬스 체크: `/api/health`

### 2) 권장 환경변수
- `PORT=3000`
- `PYTHON_BIN=python3`
- `DATA_ROOT=/app/data`

`DATA_ROOT`를 사용하면 JSON 데이터와 업로드 PDF 저장 위치를 클라우드 환경에서 바꿀 수 있습니다.

### 3) 운영 시 주의
- 이 앱은 기본적으로 로컬 파일(`consultations.json`, 업로드 PDF)에 데이터를 저장합니다.
- 인스턴스 재생성/재배포 시 데이터 유실을 막으려면:
  - Cloudtype 영구 스토리지 경로를 `DATA_ROOT`로 지정하거나,
  - 외부 DB + 오브젝트 스토리지(S3 등)로 분리하는 것이 안전합니다.
