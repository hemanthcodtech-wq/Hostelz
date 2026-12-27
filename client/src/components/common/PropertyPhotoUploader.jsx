import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { uploadMediaFile } from '../../services/upload.service';
import { getErrorMessage, resolveMediaUrl } from '../../utils/format';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 10 * 1024 * 1024;

export default function PropertyPhotoUploader({
  images = [],
  onChange,
  propertyId = null,
  maxImages = 8,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFilesSelected = async (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (selectedFiles.length === 0) return;

    const remainingSlots = Math.max(0, maxImages - images.length);
    if (remainingSlots === 0) {
      toast.error(`You can upload up to ${maxImages} photos.`);
      return;
    }

    const toUpload = selectedFiles.slice(0, remainingSlots);
    setUploading(true);
    const nextImages = [...images];
    let uploadedCount = 0;

    try {
      for (const file of toUpload) {
        if (!ALLOWED_TYPES.has(file.type)) {
          toast.error(`${file.name}: Only JPEG, PNG, and WEBP images are allowed.`);
          continue;
        }
        if (file.size > MAX_BYTES) {
          toast.error(`${file.name}: Image must be 10 MB or smaller.`);
          continue;
        }
        const uploaded = await uploadMediaFile(file, { folder: 'properties', propertyId });
        if (!uploaded.url) {
          toast.error(`${file.name}: Upload completed without a display URL.`);
          continue;
        }
        nextImages.push({
          url: uploaded.url,
          key: uploaded.key || '',
          caption: '',
          isPrimary: nextImages.length === 0,
        });
        uploadedCount += 1;
      }

      if (uploadedCount > 0) {
        onChange?.(nextImages);
        toast.success(
          uploadedCount === 1
            ? 'Photo uploaded to cloud storage!'
            : `${uploadedCount} photos uploaded to cloud storage!`
        );
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Photo upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = (index) => {
    const next = images.map((img, i) => ({
      ...img,
      isPrimary: i === index,
    }));
    onChange?.(next);
  };

  const handleRemove = (index) => {
    const removedPrimary = Boolean(images[index]?.isPrimary);
    const next = images.filter((_, i) => i !== index);
    if (removedPrimary && next.length > 0 && !next.some((i) => i.isPrimary)) {
      next[0] = { ...next[0], isPrimary: true };
    }
    onChange?.(next);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[#06281F]">Property Photos</span>
          <span className="block text-[11px] text-[#64748B]">
            Upload up to {maxImages} JPEG/PNG/WEBP photos (max 10 MB each). Stored securely in S3.
          </span>
        </div>
        <button
          type="button"
          disabled={uploading || images.length >= maxImages}
          onClick={() => inputRef.current?.click()}
          className="px-3 py-2 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] hover:bg-[#E6F7F2] text-xs font-semibold text-[#006A62] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
          <span>{uploading ? 'Uploading...' : 'Upload Photos'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFilesSelected}
          className="hidden"
        />
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {images.map((img, idx) => (
            <div
              key={`${img.key || img.url}-${idx}`}
              className={`relative rounded-xl overflow-hidden border bg-[#F3FFF9] aspect-[4/3] group ${
                img.isPrimary ? 'border-[#006A62] ring-2 ring-[#006A62]/20' : 'border-slate-200'
              }`}
            >
              <img
                src={resolveMediaUrl(img.url)}
                alt={img.caption || `Property photo ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              {img.isPrimary && (
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#06281F] text-[#02D8B4] text-[10px] font-bold">
                  Cover
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/70 to-transparent flex items-center justify-between gap-1">
                {!img.isPrimary ? (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(idx)}
                    title="Set as cover photo"
                    className="px-2 py-1 rounded-lg bg-white/90 hover:bg-white text-[10px] font-semibold text-[#06281F] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Star className="w-3 h-3" /> Cover
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label="Remove photo"
                  className="p-1 rounded-lg bg-red-600/90 hover:bg-red-600 text-white cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
