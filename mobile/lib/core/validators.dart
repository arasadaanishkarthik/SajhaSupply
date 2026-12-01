class AppValidators {
  const AppValidators._();

  static String? requiredField(String? value, {String label = 'This field'}) {
    if (value == null || value.trim().isEmpty) {
      return '$label is required';
    }
    return null;
  }

  static String? minLength(
    String? value,
    int min, {
    String label = 'This field',
  }) {
    if (value == null || value.trim().length < min) {
      return '$label must be at least $min characters';
    }
    return null;
  }

  static String? email(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Email is required';
    final regex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
    if (!regex.hasMatch(v)) return 'Enter a valid email address';
    return null;
  }

  static String? phone(String? value, {bool required = false}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return required ? 'Phone number is required' : null;
    final digits = v.replaceAll(RegExp(r'\D'), '');
    if (digits.length < 10 || digits.length > 15) {
      return 'Enter a valid phone number';
    }
    return null;
  }

  static String? pinCode(String? value, {bool required = false}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return required ? 'PIN code is required' : null;
    if (!RegExp(r'^\d{6}$').hasMatch(v)) return 'Enter a 6-digit PIN code';
    return null;
  }

  static String? positiveNumber(String? value, {String label = 'Amount'}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return '$label is required';
    final parsed = double.tryParse(v);
    if (parsed == null || parsed <= 0) return '$label must be greater than 0';
    return null;
  }

  static String? nonNegativeNumber(String? value, {String label = 'Value'}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return '$label is required';
    final parsed = double.tryParse(v);
    if (parsed == null || parsed < 0) return '$label cannot be negative';
    return null;
  }

  static String? positiveInt(
    String? value, {
    String label = 'Quantity',
    int min = 1,
  }) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return '$label is required';
    final parsed = int.tryParse(v);
    if (parsed == null || parsed < min) return '$label must be at least $min';
    return null;
  }
}
