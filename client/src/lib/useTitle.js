import { useEffect } from 'react';

export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Makan` : 'Makan مكان · Short stays across Egypt';
  }, [title]);
}
