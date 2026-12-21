package com.kliq.manager.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kliq.manager.i18n.longDate
import com.kliq.manager.i18n.t
import com.kliq.manager.ui.theme.Kliq
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/** Campo de data (o <input type="date"> do site): abre o calendário do Material no verde da marca */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateField(
    value: String,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    min: String? = null,
    max: String? = null,
) {
    var open by remember { mutableStateOf(false) }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (label != null) Text(label, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Kliq.Ardosia)
        Row(
            Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(RoundedCornerShape(12.dp)).background(Color.White)
                .border(1.dp, Kliq.BordaForte, RoundedCornerShape(12.dp)).clickable { open = true }.padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(if (value.isNotEmpty()) longDate(value) else "", Modifier.weight(1f), fontSize = 16.sp, maxLines = 1)
            Icon(Icons.Filled.CalendarMonth, null, Modifier.size(18.dp), tint = Kliq.Floresta)
        }
    }
    if (open) {
        val toMillis = { d: String -> LocalDate.parse(d).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli() }
        val minMs = min?.let(toMillis)
        val maxMs = max?.let(toMillis)
        val state = rememberDatePickerState(
            initialSelectedDateMillis = value.takeIf { it.isNotEmpty() }?.let(toMillis),
            selectableDates = object : SelectableDates {
                override fun isSelectableDate(utcTimeMillis: Long) = (minMs == null || utcTimeMillis >= minMs) && (maxMs == null || utcTimeMillis <= maxMs)
            },
        )
        val colors = DatePickerDefaults.colors(
            containerColor = Color.White,
            selectedDayContainerColor = Kliq.Floresta,
            todayDateBorderColor = Kliq.Folha,
            todayContentColor = Kliq.Floresta,
            selectedYearContainerColor = Kliq.Floresta,
        )
        DatePickerDialog(
            onDismissRequest = { open = false },
            confirmButton = {
                TextButton({
                    state.selectedDateMillis?.let { onChange(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString()) }
                    open = false
                }) { Text("OK", color = Kliq.Floresta, fontWeight = FontWeight.SemiBold) }
            },
            dismissButton = { TextButton({ open = false }) { Text(t("Voltar"), color = Kliq.Ardosia) } },
            colors = colors,
        ) { DatePicker(state, colors = colors, showModeToggle = false) }
    }
}
