# kotlinx.serialization: mantém os serializers gerados dos modelos da API
-keepattributes *Annotation*, InnerClasses
-keepclassmembers class com.kliq.manager.data.** { *** Companion; kotlinx.serialization.KSerializer serializer(...); }
-keep,includedescriptorclasses class com.kliq.manager.data.**$$serializer { *; }
