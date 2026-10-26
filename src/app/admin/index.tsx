import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import tw from 'twrnc';
import { AppText, HeadingText } from '@/components/app-ui';
import { AdminButton, AdminError, AdminLoading, AdminPage, AdminPair, AdminPanel } from '@/components/admin/ui';
import AdminSelect from '@/components/admin/select-field';
import { useI18n } from '@/context/i18n-context';
import { categories, categoryLabel, BadgeType, ServiceCategory } from '@/data/app-data';
import { adminApi, AdminApiError } from '@/lib/admin-api';
import { AdminLoginForm } from '@/components/admin/login-form';
import { AdminCourseDetail, AdminCourseSummary, createCourse } from '@/lib/admin-model';

export default function AdminCourses() {
  const { t, language, formatNumber } = useI18n(); const router = useRouter();
  const [courses, setCourses] = useState<AdminCourseSummary[] | null>(null); const [error, setError] = useState<unknown>(null);
  const [creating, setCreating] = useState(false); const [badge, setBadge] = useState<BadgeType>('fundamental'); const [service, setService] = useState<ServiceCategory | 'all'>('all');
  const [title, setTitle] = useState(''); const [titleBn, setTitleBn] = useState(''); const [busy, setBusy] = useState(false); const [createError, setCreateError] = useState<unknown>(null);
  const lock = useRef(false);
  const load = useCallback((signal?: AbortSignal) => adminApi<AdminCourseSummary[]>('/courses', { signal })
    .then(result => { if (!signal?.aborted) setCourses(result); })
    .catch(e => { if (!signal?.aborted) setError(e); }), []);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  const retryLoad = () => { setCourses(null); setError(null); void load(); };
  const create = async () => {
    if (lock.current) return; lock.current = true; setBusy(true); setCreateError(null);
    try {
      const course = { ...createCourse(badge, service), title, titleBn };
      const detail = await adminApi<AdminCourseDetail>('/courses', { method: 'POST', body: { course } });
      router.push({ pathname: '/admin/courses/[id]', params: { id: detail.course.id } });
    } catch (e) { setCreateError(e); } finally { lock.current = false; setBusy(false); }
  };
  const serviceName = (value: ServiceCategory | 'all') => value === 'all' ? t('adminAllServices') : categoryLabel(value, language);
  return <AdminPage>
    <View style={tw`flex-row items-start justify-between flex-wrap gap-5`}><View style={[tw`gap-3`, { flex: 1, minWidth: 240 }]}>
      <AppText style={tw`text-sm text-slate-500`}>{t('adminAdmin')}</AppText><HeadingText accessibilityRole="header" style={tw`text-3xl font-bold`}>{t('adminCatalogue')}</HeadingText>
      <AppText style={tw`text-base leading-7 text-slate-500`}>{t('adminCatalogueDetail')}</AppText></View>
      <AdminButton label={t('adminCreateCourse')} onPress={() => { setCreating(true); setCreateError(null); }} disabled={busy} testID="admin-create-course" />
    </View>
    {creating ? <AdminPanel title={t('adminNewCourse')} detail={t('adminCreateDetail')}>
      <View style={tw`flex-row flex-wrap gap-4`}><AdminSelect label={t('adminBadge')} value={badge} disabled={busy} onChange={value => setBadge(value as BadgeType)}
        options={(['fundamental', 'safety'] as const).map(value => ({ value, label: t(value) }))} testID="admin-create-badge" />
        <AdminSelect label={t('adminService')} value={service} disabled={busy} onChange={value => setService(value as ServiceCategory | 'all')}
          options={['all' as const, ...categories.map(x => x.name)].map(value => ({ value, label: serviceName(value) }))} testID="admin-create-service" />
      </View>
      <AdminPair label={t('adminCourseTitle')} value={title} valueBn={titleBn} onChange={(a, b) => { setTitle(a); setTitleBn(b); }} disabled={busy} />
      {createError ? <AdminError error={createError} /> : null}
      {createError instanceof AdminApiError && createError.status === 401 ? <AdminLoginForm onSuccess={() => setCreateError(null)} /> : null}
      <View style={tw`flex-row flex-wrap gap-3 justify-end`}><AdminButton label={t('adminCancel')} onPress={() => setCreating(false)} disabled={busy} secondary />
        <AdminButton label={busy ? t('adminSaving') : t('adminCreateDraft')} onPress={() => void create()} disabled={busy} testID="admin-create-submit" /></View>
    </AdminPanel> : null}
    {error ? <View style={tw`gap-4`}><AdminError error={error} retry={retryLoad} />
      {error instanceof AdminApiError && error.status === 401 ? <AdminPanel title={t('adminLogin')}><AdminLoginForm onSuccess={retryLoad} /></AdminPanel> : null}
    </View> : courses === null ? <AdminLoading /> : !courses.length ?
      <AdminPanel title={t('adminEmpty')} detail={t('adminEmptyDetail')} /> :
      <View style={tw`gap-4`}>{courses.map(course => <View key={course.id} testID={`admin-course-${course.id}`} style={tw`bg-white border border-slate-200 p-5 gap-4`}>
        <View style={tw`flex-row justify-between items-start flex-wrap gap-4`}><View style={[tw`gap-2`, { flex: 1, minWidth: 200 }]}>
          <AppText style={tw`text-xs text-slate-500`}>{serviceName(course.service)} · {t(course.badge)}</AppText>
          <HeadingText style={tw`text-xl font-bold`}>{(language === 'bn' ? course.titleBn : course.title) || t('adminUntitled')}</HeadingText>
        </View><View style={[tw`px-3 py-1`, { backgroundColor: !course.publishedRevision ? '#EEF2F6' : course.dirty ? '#FFF4DD' : '#EAF6ED' }]}>
          <AppText style={tw`text-xs leading-6 text-slate-700`}>{!course.publishedRevision ? t('adminDraft') : course.dirty ? t('adminUnpublishedChanges') : t('adminPublished')}</AppText>
        </View></View>
        <View style={tw`flex-row items-center justify-between flex-wrap gap-4`}><AppText style={tw`text-sm text-slate-500`}>{t('adminLessons')} {formatNumber(course.lessonCount)} · {t('adminQuizzes')} {formatNumber(course.quizCount)}</AppText>
          <AdminButton label={t('adminOpenCourse')} secondary small onPress={() => router.push({ pathname: '/admin/courses/[id]', params: { id: course.id } })} />
        </View>
      </View>)}</View>}
  </AdminPage>;
}
