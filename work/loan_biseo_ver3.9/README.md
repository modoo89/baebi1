# 담백스퀘어 대출비서 Pro

## 환경 변수 설정

### Cloudtype 설정 방법

1. Cloudtype 대시보드에서 프로젝트 선택
2. **환경 변수** 또는 **Environment Variables** 메뉴로 이동
3. 다음 환경 변수를 추가:

```
GEMINI_API_KEY=새로운_API_키_여기에_입력
```

### Gemini API 키 발급 방법

1. [Google AI Studio](https://aistudio.google.com/app/apikey) 접속
2. **Get API Key** 클릭
3. 새 API 키 생성 또는 기존 키 선택
4. 생성된 API 키를 복사하여 Cloudtype 환경 변수에 설정

### 로컬 개발 환경 설정

1. 프로젝트 루트에 `.env` 파일 생성
2. `.env.example` 파일을 참고하여 환경 변수 설정:

```env
GEMINI_API_KEY=your_api_key_here
```

## 실행 방법

```bash
npm install
npm start
```

## Python PDF 파서(신규)

PDF 기반 JSON 파싱 및 자동 입력은 Python 파서를 사용합니다.

```bash
python3 -m pip install -r python/requirements.txt
```

필요 시 실행 바이너리를 환경 변수로 지정할 수 있습니다.

```bash
export PYTHON_BIN=python3
```

## 주요 기능

- 등기부 등본 자동 분석
- AI 기반 대출 한도 리포트 생성
- PDF 업로드(클릭/드래그) 및 분석
- Python 기반 PDF -> JSON 파싱 자동입력 (`/api/parse-pdf`)
- 실제 업로드 API (`/api/upload-pdf`, multipart/form-data)
- 리포트 저장 및 공유
