import { handleUpload } from '@vercel/blob/client';
import { requireAdmin } from '../../../lib/auth';
import { ALLOWED_TYPES, MAX_FILE_MB } from '../../../lib/constants';
import { UserError, json, readBody, route } from '../../../lib/http';

// 파일은 이 서버를 거치지 않고 브라우저에서 Blob으로 바로 올라간다.
// 여기서는 관리자인지 확인하고 업로드 허가만 내준다.
export const POST = route(async (request) => {
  const body = await readBody(request);
  requireAdmin(request);
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new UserError(500, 'BLOB_READ_WRITE_TOKEN이 없어요. Blob 저장소 연결 설정을 확인해 주세요.');
  }
  const result = await handleUpload({
    body,
    request,
    onBeforeGenerateToken: async (pathname) => {
      if (!pathname.startsWith('media/')) throw new UserError(400, '잘못된 경로예요.');
      return {
        allowedContentTypes: ALLOWED_TYPES,
        maximumSizeInBytes: MAX_FILE_MB * 1024 * 1024,
        addRandomSuffix: true,
        validUntil: Date.now() + 2 * 60 * 60 * 1000,
      };
    },
  });
  return json(result);
});
