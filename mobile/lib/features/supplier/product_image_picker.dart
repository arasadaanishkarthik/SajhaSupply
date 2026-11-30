import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

class ProductImageException implements Exception {
  const ProductImageException(this.message);
  final String message;

  @override
  String toString() => message;
}

class ProductImagePicker {
  ProductImagePicker({ImagePicker? picker}) : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;
  static const int maxImageBytes = 5 * 1024 * 1024; // 5 MB

  Future<XFile?> takeProductPhoto() async {
    try {
      final file = await _picker.pickImage(
        source: ImageSource.camera,
        imageQuality: 80,
        maxWidth: 1600,
      );
      if (file != null) {
        await _validateFileSize(file);
      }
      return file;
    } on PlatformException catch (e) {
      if (e.code == 'camera_access_denied') {
        throw const ProductImageException(
          'Camera permission denied. Please enable camera access in Settings or choose from Gallery.',
        );
      }
      throw ProductImageException(e.message ?? 'Unable to open camera.');
    }
  }

  Future<XFile?> selectFromGallery() async {
    try {
      final file = await _picker.pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1600,
      );
      if (file != null) {
        await _validateFileSize(file);
      }
      return file;
    } on PlatformException catch (e) {
      if (e.code == 'photo_access_denied') {
        throw const ProductImageException(
          'Gallery permission denied. Please allow photo access in Settings.',
        );
      }
      throw ProductImageException(e.message ?? 'Unable to select image from gallery.');
    }
  }

  Future<void> _validateFileSize(XFile file) async {
    final size = await file.length();
    if (size > maxImageBytes) {
      final mb = (size / (1024 * 1024)).toStringAsFixed(1);
      throw ProductImageException(
        'Image is too large ($mb MB). Please select a photo under 5 MB.',
      );
    }
  }
}

