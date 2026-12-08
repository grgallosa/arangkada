import { useState } from 'react';
import Icon from './Icon.jsx';
import { imageUrl } from '../lib/loader.js';

function QuestionPicture({ q, loading }) {
  const [failed, setFailed] = useState(false);
  const hasDimensions = Number.isInteger(q.image_width) && q.image_width > 0
    && Number.isInteger(q.image_height) && q.image_height > 0;

  return (
    <figure className="picture">
      <div className={`${q.image_file ? 'picture-frame' : ''}${!q.image_file || failed ? ' picture-missing' : ''}`}>
        {q.image_file && !failed ? (
          <img
            src={imageUrl(q.image_file)}
            alt={q.image_description || 'Picture for this question'}
            width={hasDimensions ? q.image_width : 320}
            height={hasDimensions ? q.image_height : 320}
            loading={loading}
            decoding="async"
            onError={() => setFailed(true)}
          />
        ) : (
          <>
            <Icon name="image" size={26} />
            <p>
              <strong>{q.image_file ? 'Image unavailable.' : 'Picture not added yet.'}</strong>{' '}
              {q.image_description || 'The picture for this question could not be loaded.'}
            </p>
          </>
        )}
      </div>
    </figure>
  );
}

/** Key the image state by question and file so an error cannot hide the next image. */
export default function Picture({ q, loading = 'eager' }) {
  if (!q.image_file && !q.image_description) return null;
  return <QuestionPicture key={JSON.stringify([q.id, q.image_file])} q={q} loading={loading} />;
}
