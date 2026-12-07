<template>
  <ProjectWizardLayout
    :title="pageTitle"
    :show-banner="false"
    :show-steps="false"
    :is-dirty="isDirty"
    @last-page="$router.back()"
  >
    <template #step-fallback>
      <form class="quick-start" @submit.prevent="onSubmit">
        <FormSubsection
          kind="text"
          :title="t('addProject.info.projectNameLabel')"
          for-id="projectName"
          v-model="projectName"
          :placeholder="t('addProject.info.projectNamePlaceholder')"
          :input-attrs="PROJECT_NAME_INPUT_ATTRS"
          :disabled="loading"
          required
        />

        <FormSubsection
          kind="textarea"
          :title="t('addProject.info.descriptionLabel')"
          for-id="projectDescription"
          v-model="projectDescription"
          :placeholder="t('addProject.info.descriptionPlaceholder')"
          :rows="3"
          :disabled="loading"
        />
      </form>

      <!-- Footer actions are rendered by App (meta.footer = 'action'). -->
    </template>
  </ProjectWizardLayout>
</template>

<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import ProjectWizardLayout from '@/components/features/project/ProjectWizardLayout.vue'
import FormSubsection from '@/components/features/add-project/form/FormSubsection.vue'
import { useFooterContext } from '@/composables/footerContext'

import { auth } from '@/firebaseConfig'
import { createProject } from '@/services/firestore/projects'
import { startRecordForProject } from '@/services/records/startRecordForProject'
import { useAchievementStore } from '@/stores/achievementStore'
import { openError } from '@/services/ui/notice'

// No browser autofill list (Chrome adds its own "x" to past entries, which makes no sense here).
const PROJECT_NAME_INPUT_ATTRS = Object.freeze({ autocomplete: 'off' })

defineOptions({ name: 'QuickStartRecordView' })

const { t } = useI18n({ useScope: 'global' })
const router = useRouter()
const achievementStore = useAchievementStore()
const footer = useFooterContext()

const loading = ref(false)

const draft = ref({
  name: '',
  description: ''
})

const projectName = computed({
  get: () => draft.value.name,
  set: (value) => {
    draft.value.name = String(value ?? '')
  }
})

const projectDescription = computed({
  get: () => draft.value.description,
  set: (value) => {
    draft.value.description = String(value ?? '')
  }
})

const pageTitle = computed(() => t('user.addRecord.actions.quickAddProject', { stitch: t('crochet.stitches.singleCrochet') }))

const isDirty = computed(() => {
  const hasName = Boolean(String(draft.value?.name || '').trim())
  const hasDesc = Boolean(String(draft.value?.description || '').trim())
  return hasName || hasDesc
})

// The design starts with one part and an empty stitch table; rows are added later.
const buildComponentList = (projectName) => {
  return [
    {
      name: `${projectName} 1`,
      type: 'component',
      count: 1,
      yarn: [],
      hook: [],
      metadata: {
        yarn: [],
        hook: []
      },
      content: {
        type: 0,
        row_list: [],
        row_groups: [],
        consume: 0,
        generate: 0
      }
    }
  ]
}

const onSubmit = async () => {
  const user = auth.currentUser
  if (!user) return

  const name = String(draft.value.name || '').trim()
  const description = String(draft.value.description || '').trim()

  if (!name) {
    await openError({ title: t('common.error'), message: t('addProject.info.errors.projectNameRequired'), confirmText: t('common.ok') })
    return
  }

  loading.value = true
  try {
    const component_list = buildComponentList(name)
    const projectData = {
      name,
      description,
      component_list,
      is_public: false,
      authorId: user.uid,
      createdAt: new Date().toISOString()
    }

    const projectId = await createProject(projectData)
    await achievementStore.scanAndAwardNow(user.uid)

    const { recordId } = await startRecordForProject({
      uid: user.uid,
      projectId,
      projectName: name,
      projectImage: '',
      componentList: component_list
    })

    await router.replace({ name: 'record', params: { record_id: recordId } })
  } catch (error) {
    console.error('Quick start failed:', error)
    await openError({
      title: t('common.error'),
      message: t('user.addRecord.errors.quickAddFailed'),
      confirmText: t('common.ok')
    })
  } finally {
    loading.value = false
  }
}

watch(
  () => [loading.value],
  () => {
    footer.setActions({
      ariaLabel: t('user.addRecord.quick.submitBarAria'),
      justify: 'space-between',
      secondary: {
        label: t('common.cancel'),
        disabled: loading.value,
        onClick: () => router.back()
      },
      primary: {
        label: loading.value ? t('common.loading') : t('user.addRecord.quick.createAndStart'),
        disabled: loading.value,
        onClick: onSubmit
      }
    })
  },
  { immediate: true }
)

onBeforeUnmount(() => footer.clearActions())
</script>

<style scoped>
.quick-start {
  max-width: 600px;
  margin: 0 auto;
}
</style>
