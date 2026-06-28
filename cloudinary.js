import { CONFIG } from './config.js';

export async function uploadFilesToCloudinary(fileList) {
  if (!fileList || fileList.length === 0) return [];
  const files = Array.from(fileList).slice(0, CONFIG.MAX_PHOTOS);
  const urls = [];
  for (const file of files) {
    const resized = await resizeImage(file, CONFIG.IMAGE_MAX_SIZE, CONFIG.IMAGE_QUALITY);
    const form = new FormData();
    form.append('file', resized);
    form.append('upload_preset', CONFIG.CLOUDINARY_UPLOAD_PRESET);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CONFIG.CLOUDINARY_CLOUD_NAME}/image/upload`, { method:'POST', body:form });
    if (!res.ok) throw new Error('Cloudinary 업로드 실패');
    const data = await res.json();
    urls.push(data.secure_url);
  }
  return urls;
}

function resizeImage(file, maxSize, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('사진 읽기 실패'));
    reader.onload = e => {
      const img = new Image();
      img.onerror = () => reject(new Error('사진 처리 실패'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxSize) { height *= maxSize / width; width = maxSize; }
        if (height >= width && height > maxSize) { width *= maxSize / height; height = maxSize; }
        canvas.width = Math.round(width); canvas.height = Math.round(height);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
