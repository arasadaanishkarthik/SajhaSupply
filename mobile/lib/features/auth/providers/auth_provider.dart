import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/models.dart';
import '../data/auth_repository.dart';

final authUserProvider = Provider<AppUser?>((ref) {
  return ref.watch(currentUserProvider);
});
