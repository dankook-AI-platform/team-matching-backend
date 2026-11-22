"""매칭 엔진 (DB를 모르는 순수 계산).

- common/   두 방식이 같이 쓰는 가용 시간, 유사도, 최적화, 회의 시간 추천
- recruit/  모집형: 신청자만 대상, 바로 최적화
- auto/     자동형: 수강생 전체 대상, 유사도로 초기 그룹을 만든 뒤 최적화
"""

from app.matching.auto.planner import plan_auto_teams
from app.matching.recruit.planner import plan_recruit_teams

MATCHING_TYPES = ("recruit", "auto")

PLANNERS = {
    "recruit": plan_recruit_teams,
    "auto": plan_auto_teams,
}
