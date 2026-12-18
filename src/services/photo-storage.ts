import { File, Paths } from 'expo-file-system';

import type { PhotoStorage } from './visit-service';

export function savedPhotoUri(name: string) {
  return new File(Paths.document, name).uri;
}

export const photoStorage: PhotoStorage = {
  async persist(uri, id) {
    const source = new File(uri);
    const name = `shop-${id}${source.extension || '.jpg'}`;
    const destination = new File(Paths.document, name);
    await source.copy(destination);
    return name;
  },
  remove(name) {
    const file = new File(Paths.document, name);
    if (file.exists) file.delete();
  },
};
