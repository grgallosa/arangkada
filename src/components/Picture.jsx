import { useState } from 'react';
import Icon from './Icon.jsx';
import { imageUrl } from '../lib/loader.js';

function PictureImage({ src, alt, width, height, flip, loading }) {
  const [failed, setFailed] = useState(false);
  const hasDimensions = Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0;

  if (failed) {
    return (
      <div className="picture-missing">
        <Icon name="image" size={26} />
        <p><strong>Image unavailable.</strong> {alt}</p>
      </div>
    );
  }

  return (
    <img
      src={imageUrl(src)}
      alt={alt}
      width={hasDimensions ? width : 320}
      height={hasDimensions ? height : 320}
      loading={loading}
      decoding="async"
      fetchPriority="high"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      onError={() => setFailed(true)}
    />
  );
}

function QuestionPicture({ q, loading }) {
  const alt = q.image_description || 'Picture for this question';
  const images = [];
  if (q.image_file) {
    images.push({
      src: q.image_file,
      alt,
      width: q.image_width,
      height: q.image_height,
      flip: q.image_flip_horizontal === true,
    });
  }
  if (q.additional_image_file) {
    images.push({
      src: q.additional_image_file,
      alt: q.additional_image_flip_horizontal ? `${alt} (mirrored horizontally)` : alt,
      width: q.additional_image_width,
      height: q.additional_image_height,
      flip: q.additional_image_flip_horizontal === true,
    });
  }

  return (
    <figure className="picture">
      <div className={`${images.length ? 'picture-frame' : ''}${!images.length ? ' picture-missing' : ''}${images.length > 1 ? ' picture-pair' : ''}`}>
        {images.length ? images.map((image, index) => (
          <PictureImage
            key={`${image.src}-${index}`}
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            flip={image.flip}
            loading={loading}
          />
        )) : (
          <>
            <Icon name="image" size={26} />
            <p>
              <strong>Picture not added yet.</strong>{' '}
              {q.image_description || 'The picture for this question could not be loaded.'}
            </p>
          </>
        )}
      </div>
    </figure>
  );
}

/** Key the image state by question and files so an error cannot hide the next image. */
export default function Picture({ q, loading = 'eager' }) {
  if (!q.image_file && !q.additional_image_file && !q.image_description) return null;
  if (!q.image_file && !q.additional_image_file && q.choice_images) return null;
  return (
    <QuestionPicture
      key={JSON.stringify([q.id, q.image_file, q.additional_image_file, q.image_flip_horizontal, q.additional_image_flip_horizontal])}
      q={q}
      loading={loading}
    />
  );
}
