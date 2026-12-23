# 최애 떡밥 투표

관리자가 사진·영상을 올리면 방문자가 좋아하는 떡밥 3개를 고르고, 관리자가 원할 때 득표 순위를 공개하는 사이트입니다.

- `/` 투표 페이지 (공유할 주소)
- `/admin` 관리자 페이지

## 배포

1. 이 폴더의 내용을 GitHub 저장소에 올리고 Vercel에서 **Add New → Project**로 가져와 배포합니다. `package.json`이 저장소 맨 위에 있어야 합니다.
   GitHub 없이 하려면 Node.js 22 이상을 설치하고 이 폴더에서 `npx vercel --prod`를 실행합니다.
2. Vercel 프로젝트의 **Storage**에서 **Blob**을 만듭니다.
   - 접근 권한은 **Public**
   - **Add a read-write token env var to this connection** 체크
3. 같은 **Storage** 화면에서 **Upstash for Redis**를 추가하고 이 프로젝트에 연결합니다.
4. **Settings → Environment Variables**에 `ADMIN_PASSWORD`를 추가합니다. 8자 이상이어야 합니다.
5. **Deployments**에서 최신 배포를 **Redeploy**합니다. 환경 변수는 새로 배포해야 적용됩니다.
6. `/admin`에 접속해 떡밥을 3개 이상 올리고 `/` 주소를 공유합니다.

## 내 컴퓨터에서 실행

Blob과 Redis 연결에 Development 환경을 포함하고 `ADMIN_PASSWORD`도 Development에 추가한 뒤 실행합니다.

```
npm install
npx vercel link
npx vercel env pull .env.local
npm run dev
```

## 바꾸기 쉬운 값

`lib/constants.js`에서 고르는 개수와 파일 최대 크기를 바꿀 수 있습니다.

## 알아둘 점

- 중복 투표는 브라우저 쿠키로 막습니다. 다른 기기나 시크릿 창에서는 다시 투표할 수 있습니다.
- 올린 파일은 주소를 아는 사람이면 누구나 볼 수 있습니다.
- 아이폰 MOV(HEVC) 영상은 일부 브라우저에서 재생되지 않을 수 있습니다. MP4(H.264)가 가장 안전합니다.
