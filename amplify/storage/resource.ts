
import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'edurelayCourseMaterials',

  access: allow => ({
    'course-materials/{entity_id}/*': [
      allow.entity('identity').to([
        'read',
        'write',
        'delete',
      ]),
    ],
  }),
});
