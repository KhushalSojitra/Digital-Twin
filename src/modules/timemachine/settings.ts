import { useTmSetting } from './tmUi'

/** A site or floor without a walk for this many days is pointed out. */
export const useStale = () => useTmSetting('site.staleDays', 14)[0]
/** For a bill, a walk older than this many days is not enough: more may be done since. */
export const useBillDays = () => useTmSetting('bill.oldDays', 7)[0]
