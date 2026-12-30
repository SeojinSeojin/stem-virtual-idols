from unittest import TestCase
from unittest.mock import Mock
from mbti_queue import batch, parse


class QueueTests(TestCase):
    def test_only_failed_item(self):
        run = Mock(side_effect=lambda key: 1 if key == "mbti-003" else 0)
        token, delay, held = batch("mbti-all", {"001"}, run)
        self.assertEqual((parse(token), delay, held), ((0, {"003": 1}), 15, []))
        self.assertEqual(run.call_count, 12)
        run.assert_called_with("mbti-013")
        self.assertEqual(batch(token, {"003"}, self.fail)[0], "")

    def test_quota_after_local_failure(self):
        token, delay, held = batch("mbti-retry-0-001_0-002_0-003_0-004_0",
                                  set(), Mock(side_effect=[1, 0, 75]))
        self.assertEqual((parse(token), delay, held),
                         ((1, {"001": 1, "003": 0, "004": 0}), 180, []))
        self.assertEqual(batch(token, set(), lambda key: 0)[0], "")

    def test_limits_and_validation(self):
        self.assertEqual(batch("mbti-retry-10-001_3-002_1", set(),
                               Mock(side_effect=[1, 75])), ("", 15, ["001", "002"]))
        for value in ("mbti-014", "mbti-retry-0-001_1-001_2", "mbti-retry-0-100_0"):
            with self.assertRaises(ValueError):
                parse(value)
