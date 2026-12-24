import { useTmSetting } from './tmUi'

/** A site or floor without a walk for this many days is pointed out. */
export const useStale = () => useTmSetting('site.staleDays', 14)[0]
